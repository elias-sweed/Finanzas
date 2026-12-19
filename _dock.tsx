import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type DockSide = 'bottom' | 'top' | 'left' | 'right';

export type DockMenuItem = {
  label?: React.ReactNode;
  onClick?: () => void;
  icon?: React.ReactNode;
  checked?: boolean;
  disabled?: boolean;
  shortcut?: React.ReactNode;
  items?: DockMenuItem[];
  separator?: boolean;
};

export type DockItemData = {
  icon?: React.ReactNode;
  label?: string;
  onClick?: () => void;
  className?: string;
  active?: boolean;
  badge?: React.ReactNode;
  menu?: DockMenuItem[];
  separator?: boolean;
};

export type DockSpring = {
  mass?: number;
  stiffness?: number;
  damping?: number;
};

export type DockProps = {
  items?: DockItemData[];
  position?: DockSide;
  theme?: 'dark' | 'light';
  baseItemSize?: number;
  magnification?: number;
  distance?: number;
  panelHeight?: number;
  gap?: number;
  roundness?: number;
  spring?: DockSpring;
  bounce?: boolean;
  autoHide?: boolean;
  tiles?: boolean;
  showLabels?: boolean;
  showIndicators?: boolean;
  showBadges?: boolean;
  badgeColor?: string;
  accentColor?: string;
  className?: string;
  style?: React.CSSProperties;
};
