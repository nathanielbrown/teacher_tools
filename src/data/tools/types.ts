import type React from 'react';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface Tool {
  id: string;
  name: string;
  icon: LucideIcon;
  emoji: string;
  mainSection: string;
  section: string;
  color: string;
  yearRange: [number, number];
  description: string;
  infoContent?: ReactNode;
  helpContent?: ReactNode;
  component: React.ComponentType;
  hidden?: boolean;
}

export interface SectionMeta {
  name: string;
  key: string;
  emoji: string;
  icon: LucideIcon;
  mainSection?: string;
}

export interface MainTabMeta {
  id: 'Teacher Tools' | 'Classroom Games' | 'Student Tools';
  labelId: string;
  color: 'primary' | 'secondary' | 'accent';
}
