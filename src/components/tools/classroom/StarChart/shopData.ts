import React from 'react';

export interface StudentCustomization {
  stars: number;
  totalStars?: number;
  ownedBadges: string[];
  activeBadges?: string[];
  ownedBackgrounds?: string[];
  backgroundStyle: string;
  ownedBorders?: string[];
  borderStyle: string;
  ownedTextStyles?: string[];
  textStyle: string;
}

export interface StarChartState {
  [classId: string]: {
    [studentName: string]: StudentCustomization;
  };
}

export interface ShopItem {
  id: string;
  name: string;
  cost: number;
}

export interface BadgeItem extends ShopItem {
  emoji: string;
}

export interface StyleItem extends ShopItem {
  style: React.CSSProperties;
}

export type ShopCategory = 'badges' | 'backgrounds' | 'borders' | 'text';
export type StyleShopCategory = 'backgrounds' | 'borders' | 'text';

export interface PreviewItem {
  category: ShopCategory;
  id: string;
}

export type OwnedArrayKey =
  | 'ownedBadges'
  | 'ownedBackgrounds'
  | 'ownedBorders'
  | 'ownedTextStyles';

export type ActiveStyleKey = 'backgroundStyle' | 'borderStyle' | 'textStyle';

export interface ShopCategoryDescriptor {
  id: ShopCategory;
  ownedKey: OwnedArrayKey;
  activeKey: 'activeBadges' | ActiveStyleKey;
  labelId: string;
  defaultLabel: string;
  items: readonly (BadgeItem | StyleItem)[];
}

export const MAX_ACTIVE_BADGES = 8;

export const BADGES: BadgeItem[] = [
  { id: 'badge_unicorn', name: 'Unicorn', cost: 5, emoji: '🦄' },
  { id: 'badge_trex', name: 'T-Rex', cost: 5, emoji: '🦖' },
  { id: 'badge_rocket', name: 'Rocket', cost: 5, emoji: '🚀' },
  { id: 'badge_pizza', name: 'Pizza', cost: 5, emoji: '🍕' },
  { id: 'badge_cat', name: 'Cat', cost: 5, emoji: '🐱' },
  { id: 'badge_dog', name: 'Dog', cost: 5, emoji: '🐶' },
  { id: 'badge_lion', name: 'Lion', cost: 8, emoji: '🦁' },
  { id: 'badge_panda', name: 'Panda', cost: 8, emoji: '🐼' },
  { id: 'badge_crown', name: 'Crown', cost: 10, emoji: '👑' },
  { id: 'badge_lightning', name: 'Flash', cost: 10, emoji: '⚡' },
  { id: 'badge_alien', name: 'Alien', cost: 12, emoji: '👾' },
  { id: 'badge_dragon', name: 'Dragon', cost: 15, emoji: '🐉' },
  { id: 'badge_rainbow', name: 'Rainbow', cost: 15, emoji: '🌈' },
  { id: 'badge_diamond', name: 'Diamond', cost: 20, emoji: '💎' },
  { id: 'badge_earth', name: 'Earth', cost: 20, emoji: '🌍' },
  { id: 'badge_ufo', name: 'UFO', cost: 25, emoji: '🛸' },
  { id: 'badge_hero', name: 'Hero', cost: 30, emoji: '🦸' },
];

export const BACKGROUNDS: StyleItem[] = [
  { id: 'default', name: 'Default', cost: 0, style: { backgroundColor: 'var(--color-surface)' } },
  { id: 'sky_blue', name: 'Sky Blue', cost: 3, style: { backgroundColor: 'var(--color-info-bg)' } },
  { id: 'rose_pink', name: 'Rose Pink', cost: 3, style: { backgroundColor: 'var(--color-caution-bg)' } },
  { id: 'mint_green', name: 'Mint Green', cost: 3, style: { backgroundColor: 'var(--color-success-bg)' } },
  { id: 'sunny_yellow', name: 'Sunny Yellow', cost: 3, style: { backgroundColor: 'var(--color-warning-bg)' } },
  { id: 'lavender_purple', name: 'Lavender', cost: 5, style: { backgroundColor: 'var(--diamond-amazing-color)' } },
  { id: 'sunset_orange', name: 'Sunset', cost: 5, style: { backgroundColor: 'var(--color-accent)' } },
  { id: 'deep_space', name: 'Space', cost: 10, style: { backgroundColor: 'var(--color-neutral-900)', color: 'var(--color-neutral-50)' } },
  { id: 'gold_glitz', name: 'Gold', cost: 15, style: { background: 'linear-gradient(135deg, var(--color-warning-bg) 0%, var(--color-accent) 100%)' } },
  { id: 'cotton_candy', name: 'Candy', cost: 15, style: { background: 'linear-gradient(135deg, var(--color-caution-bg) 0%, var(--color-info-bg) 100%)' } },
  { id: 'northern_lights', name: 'Aurora', cost: 20, style: { background: 'linear-gradient(135deg, var(--color-success-bg) 0%, var(--color-info-bg) 50%, var(--diamond-amazing-color) 100%)' } },
  { id: 'royal_velvet', name: 'Velvet', cost: 25, style: { background: 'linear-gradient(135deg, var(--color-info-text) 0%, var(--diamond-amazing-color) 100%)', color: 'var(--color-white)' } },
];

export const BORDERS: StyleItem[] = [
  { id: 'default', name: 'Solid Black', cost: 0, style: { borderStyle: 'solid', borderWidth: 'var(--border-width-card)', borderColor: 'var(--color-neutral-900)' } },
  { id: 'blue_dashed', name: 'Sky Dash', cost: 3, style: { borderStyle: 'dashed', borderWidth: 'var(--border-width-card)', borderColor: 'var(--color-primary)' } },
  { id: 'pink_double', name: 'Double Rose', cost: 5, style: { borderStyle: 'double', borderWidth: 'calc(var(--border-width-card) * 1.5)', borderColor: 'var(--color-caution-text)' } },
  { id: 'teal_thick', name: 'Teal Block', cost: 5, style: { borderStyle: 'solid', borderWidth: 'calc(var(--border-width-card) * 1.5)', borderColor: 'var(--color-success-text)' } },
  { id: 'purple_dotted', name: 'Lavender Dot', cost: 8, style: { borderStyle: 'dotted', borderWidth: 'calc(var(--border-width-card) * 1.25)', borderColor: 'var(--diamond-amazing-color)' } },
  { id: 'fire_orange', name: 'Fire Orange', cost: 10, style: { borderStyle: 'solid', borderWidth: 'var(--border-width-card)', borderColor: 'var(--color-accent)' } },
  { id: 'gold_trim', name: 'Gold Trim', cost: 15, style: { borderStyle: 'solid', borderWidth: 'calc(var(--border-width-card) * 1.25)', borderColor: 'var(--color-warning-text)' } },
  { id: 'royal_indigo', name: 'Royal Indigo', cost: 20, style: { borderStyle: 'solid', borderWidth: 'calc(var(--border-width-card) * 1.25)', borderColor: 'var(--color-info-text)' } },
];

export const TEXT_STYLES: StyleItem[] = [
  { id: 'default', name: 'Default', cost: 0, style: { fontFamily: 'inherit', fontWeight: '900', color: 'var(--color-text)' } },
  { id: 'playful_blue', name: 'Blue Comic', cost: 3, style: { color: 'var(--color-info-text)', fontWeight: '900' } },
  { id: 'sweet_pink', name: 'Pink Bubble', cost: 3, style: { color: 'var(--color-caution-text)', fontWeight: '900' } },
  { id: 'neon_lime', name: 'Lime Neon', cost: 5, style: { color: 'var(--color-success-text)', fontWeight: '900' } },
  { id: 'royal_indigo_t', name: 'Royal Indigo', cost: 5, style: { color: 'var(--color-info-text)', fontWeight: '900' } },
  { id: 'retro_mono', name: 'Retro Pixel', cost: 8, style: { fontFamily: 'monospace', color: 'var(--color-success-text)', fontWeight: '900' } },
  { id: 'bubblegum', name: 'Bubblegum', cost: 10, style: { color: 'var(--color-caution-text)', textTransform: 'uppercase', letterSpacing: '0.05em' } },
  { id: 'golden_hero', name: 'Super Hero', cost: 15, style: { color: 'var(--color-warning-text)', textTransform: 'uppercase', fontStyle: 'italic' } },
];

export const SHOP_CATEGORIES: Record<ShopCategory, ShopCategoryDescriptor> = {
  badges: {
    id: 'badges',
    ownedKey: 'ownedBadges',
    activeKey: 'activeBadges',
    labelId: 'starchart.shop.tab.badges',
    defaultLabel: '🏷️ Badges',
    items: BADGES,
  },
  backgrounds: {
    id: 'backgrounds',
    ownedKey: 'ownedBackgrounds',
    activeKey: 'backgroundStyle',
    labelId: 'starchart.shop.tab.backgrounds',
    defaultLabel: '🎨 Backgrounds',
    items: BACKGROUNDS,
  },
  borders: {
    id: 'borders',
    ownedKey: 'ownedBorders',
    activeKey: 'borderStyle',
    labelId: 'starchart.shop.tab.borders',
    defaultLabel: '🏁 Borders',
    items: BORDERS,
  },
  text: {
    id: 'text',
    ownedKey: 'ownedTextStyles',
    activeKey: 'textStyle',
    labelId: 'starchart.shop.tab.text',
    defaultLabel: '🔠 Text',
    items: TEXT_STYLES,
  },
};

export const SHOP_CATEGORY_ORDER: readonly ShopCategory[] = [
  'badges',
  'backgrounds',
  'borders',
  'text',
];

export const DEFAULT_CUSTOMIZATION: StudentCustomization = {
  stars: 0,
  totalStars: 0,
  ownedBadges: [],
  activeBadges: [],
  ownedBackgrounds: ['default'],
  backgroundStyle: 'default',
  ownedBorders: ['default'],
  borderStyle: 'default',
  ownedTextStyles: ['default'],
  textStyle: 'default',
};

export const isBadgeItem = (item: BadgeItem | StyleItem): item is BadgeItem =>
  'emoji' in item;

export const normalizeCustomization = (raw?: StudentCustomization): StudentCustomization => {
  const source = raw ?? DEFAULT_CUSTOMIZATION;
  const ownedBadges = source.ownedBadges ? [...source.ownedBadges] : [];
  const activeBadges = source.activeBadges ? [...source.activeBadges] : [...ownedBadges];

  const ensureOwned = (list: string[] | undefined, activeStyle: string) => {
    const next = list ? [...list] : ['default'];
    if (!next.includes(activeStyle)) {
      next.push(activeStyle);
    }
    return next;
  };

  const backgroundStyle = source.backgroundStyle || 'default';
  const borderStyle = source.borderStyle || 'default';
  const textStyle = source.textStyle || 'default';

  return {
    stars: source.stars,
    totalStars: source.totalStars !== undefined ? source.totalStars : source.stars,
    ownedBadges,
    activeBadges,
    ownedBackgrounds: ensureOwned(source.ownedBackgrounds, backgroundStyle),
    backgroundStyle,
    ownedBorders: ensureOwned(source.ownedBorders, borderStyle),
    borderStyle,
    ownedTextStyles: ensureOwned(source.ownedTextStyles, textStyle),
    textStyle,
  };
};

export const isCustomizationItemOwned = (
  custom: StudentCustomization,
  category: ShopCategory,
  itemId: string
): boolean => {
  if (category === 'badges') {
    const badge = BADGES.find((b) => b.id === itemId);
    return badge ? custom.ownedBadges.includes(badge.emoji) : false;
  }
  const { ownedKey } = SHOP_CATEGORIES[category];
  return (custom[ownedKey] ?? ['default']).includes(itemId) || itemId === 'default';
};

export const isCustomizationItemActive = (
  custom: StudentCustomization,
  category: ShopCategory,
  itemId: string
): boolean => {
  if (category === 'badges') {
    const badge = BADGES.find((b) => b.id === itemId);
    return badge ? (custom.activeBadges ?? []).includes(badge.emoji) : false;
  }
  const activeKey = SHOP_CATEGORIES[category].activeKey as ActiveStyleKey;
  return custom[activeKey] === itemId;
};
