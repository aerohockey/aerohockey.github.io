import { COVER_ASPECT_RATIOS, type CoverAspect } from '../data/projects';

export type HomeGridSize = 'auto' | 'sm' | 'md' | 'lg';
export type HomeGridColumn =
  | 'auto'
  | 'left'
  | 'left-inset'
  | 'center'
  | 'right-inset'
  | 'right';
export type HomeGridOffsetY = 'auto' | 'none' | 'sm' | 'md' | 'lg';

export interface HomeGridConfig {
  size?: HomeGridSize;
  column?: HomeGridColumn;
  offsetY?: HomeGridOffsetY;
}

export interface HomeGridItemInput {
  coverAspect: CoverAspect;
  homeGrid?: HomeGridConfig;
}

export interface HomeGridPlacement {
  colStart: number;
  colSpan: number;
  gridRow: number;
  offsetYCss: string;
  isSolo: boolean;
}

type ConcreteSize = Exclude<HomeGridSize, 'auto'>;
type ConcreteColumn = Exclude<HomeGridColumn, 'auto'>;
type ConcreteOffsetY = Exclude<HomeGridOffsetY, 'auto'>;

// 24-column delicate editorial grid locked to the 4 vertical Header rails:
// Rail 1: Col 1      (Brand — "Evgeny Ivanov")
// Rail 2: Col 9      (Nav — "Work / About", exact 1/3)
// Rail 3: Col 17     (Tagline — "Art director with a camera", exact 2/3)
// Rail 4: Col 24 end (Language switcher — "En / Ru", right edge)
const GRID_COLUMNS = 24;
const RAIL_LEFT = 1;
const RAIL_CENTER = 9;
const RAIL_RIGHT = 17;
const MIN_PAIR_GAP = 2;

const COLUMN_PRESETS: Record<ConcreteColumn, number> = {
  left: 1,
  'left-inset': 3,
  center: 9,
  'right-inset': 14,
  right: 17,
};

const OFFSET_Y_CSS: Record<ConcreteOffsetY, string> = {
  none: '0px',
  sm: 'clamp(28px, 3vw, 52px)',
  md: 'clamp(44px, 4.4vw, 76px)',
  lg: 'clamp(60px, 5.8vw, 100px)',
};

// Delicate gallery-print scale: portraits & squares stay compact (~340px at 1440px),
// landscapes ~460px, widescreen ~520px — airy and unhurried.
const SPAN_BY_ORIENTATION: Record<
  'portrait' | 'square' | 'landscape' | 'widescreen',
  Record<ConcreteSize, number>
> = {
  portrait: { sm: 5, md: 6, lg: 7 },
  square: { sm: 5, md: 6, lg: 7 },
  landscape: { sm: 7, md: 8, lg: 9 },
  widescreen: { sm: 8, md: 9, lg: 10 },
};

function clampColStart(rawStart: number, colSpan: number): number {
  return Math.max(1, Math.min(rawStart, GRID_COLUMNS + 1 - colSpan));
}

function getOpticalColSpan(
  aspect: CoverAspect,
  size: HomeGridSize | undefined
): number {
  const concreteSize: ConcreteSize = size && size !== 'auto' ? size : 'md';
  const ratio = COVER_ASPECT_RATIOS[aspect] ?? 1;
  if (ratio < 0.9) return SPAN_BY_ORIENTATION.portrait[concreteSize];
  if (ratio <= 1.15) return SPAN_BY_ORIENTATION.square[concreteSize];
  if (ratio < 1.65) return SPAN_BY_ORIENTATION.landscape[concreteSize];
  return SPAN_BY_ORIENTATION.widescreen[concreteSize];
}

function resolveOffsetY(
  item: HomeGridItemInput,
  fallback: ConcreteOffsetY
): string {
  const cfg = item.homeGrid?.offsetY;
  const resolved: ConcreteOffsetY = cfg && cfg !== 'auto' ? cfg : fallback;
  return OFFSET_Y_CSS[resolved];
}

// Anchors a right-side card to Rail 3 (Col 17) when it fits inside the 24-col canvas;
// wider cards (span > 8) anchor flush to Rail 4 (Col 24 end).
function getRightRailStart(colSpan: number): number {
  if (RAIL_RIGHT + colSpan - 1 <= GRID_COLUMNS) {
    return RAIL_RIGHT;
  }
  return clampColStart(GRID_COLUMNS + 1 - colSpan, colSpan);
}

function hasManualColumn(item: HomeGridItemInput): boolean {
  return Boolean(item.homeGrid?.column && item.homeGrid.column !== 'auto');
}

function resolveColumnStart(
  item: HomeGridItemInput,
  colSpan: number,
  fallbackStart: number
): number {
  const col = item.homeGrid?.column;
  if (col && col !== 'auto') {
    if (col === 'right') {
      return getRightRailStart(colSpan);
    }
    return clampColStart(COLUMN_PRESETS[col], colSpan);
  }
  return clampColStart(fallbackStart, colSpan);
}

interface PairBuildResult {
  first: HomeGridPlacement;
  second: HomeGridPlacement;
  rowsUsed: number;
}

function buildPair(
  firstItem: HomeGridItemInput,
  secondItem: HomeGridItemInput,
  row: number,
  defaultFirstRail: number,
  defaultSecondOffset: ConcreteOffsetY
): PairBuildResult {
  const firstSpan = getOpticalColSpan(firstItem.coverAspect, firstItem.homeGrid?.size);
  const secondSpan = getOpticalColSpan(secondItem.coverAspect, secondItem.homeGrid?.size);

  let autoFirstRail = defaultFirstRail;
  const defaultSecondStart = getRightRailStart(secondSpan);

  // For center-right pairs on auto, fall back to Rail 1 if the first card is too wide
  // to leave clean breathing room before Rail 3 (Col 17).
  if (
    !hasManualColumn(firstItem) &&
    autoFirstRail === RAIL_CENTER &&
    RAIL_CENTER + firstSpan + MIN_PAIR_GAP > defaultSecondStart
  ) {
    autoFirstRail = RAIL_LEFT;
  }

  const firstStart = resolveColumnStart(firstItem, firstSpan, autoFirstRail);
  const firstEnd = firstStart + firstSpan;

  let secondStart = resolveColumnStart(secondItem, secondSpan, defaultSecondStart);

  // If second card is auto-positioned and first card encroaches on it, gently push second right.
  if (!hasManualColumn(secondItem)) {
    const minSecondStart = firstEnd + MIN_PAIR_GAP;
    if (secondStart < minSecondStart) {
      secondStart = clampColStart(minSecondStart, secondSpan);
    }
  }

  const secondEnd = secondStart + secondSpan;
  const collides = firstEnd > secondStart && secondEnd > firstStart;

  return {
    first: {
      colStart: firstStart,
      colSpan: firstSpan,
      gridRow: row,
      offsetYCss: resolveOffsetY(firstItem, 'none'),
      isSolo: collides,
    },
    second: {
      colStart: secondStart,
      colSpan: secondSpan,
      gridRow: collides ? row + 1 : row,
      offsetYCss: resolveOffsetY(secondItem, collides ? 'none' : defaultSecondOffset),
      isSolo: collides,
    },
    rowsUsed: collides ? 2 : 1,
  };
}

function buildSoloCenter(
  item: HomeGridItemInput,
  row: number
): HomeGridPlacement {
  const colSpan = getOpticalColSpan(item.coverAspect, item.homeGrid?.size);
  const colStart = resolveColumnStart(item, colSpan, RAIL_CENTER);
  return {
    colStart,
    colSpan,
    gridRow: row,
    offsetYCss: resolveOffsetY(item, 'none'),
    isSolo: true,
  };
}

export function computeHomeGridLayout(
  items: readonly HomeGridItemInput[]
): HomeGridPlacement[] {
  const placements: HomeGridPlacement[] = new Array(items.length);
  let i = 0;
  let currentRow = 1;
  let step = 0; // 0: pairOpening, 1: soloCenter, 2: pairEdgeCounterpoint, 3: pairCenterRight

  while (i < items.length) {
    const remaining = items.length - i;

    if (remaining === 1) {
      placements[i] = buildSoloCenter(items[i], currentRow);
      i += 1;
      currentRow += 1;
      continue;
    }

    const kind = step % 4;

    if (kind === 0) {
      const result = buildPair(items[i], items[i + 1], currentRow, RAIL_LEFT, 'md');
      placements[i] = result.first;
      placements[i + 1] = result.second;
      currentRow += result.rowsUsed;
      i += 2;
    } else if (kind === 1) {
      placements[i] = buildSoloCenter(items[i], currentRow);
      currentRow += 1;
      i += 1;
    } else if (kind === 2) {
      const result = buildPair(items[i], items[i + 1], currentRow, RAIL_LEFT, 'lg');
      placements[i] = result.first;
      placements[i + 1] = result.second;
      currentRow += result.rowsUsed;
      i += 2;
    } else {
      const result = buildPair(items[i], items[i + 1], currentRow, RAIL_CENTER, 'md');
      placements[i] = result.first;
      placements[i + 1] = result.second;
      currentRow += result.rowsUsed;
      i += 2;
    }

    step += 1;
  }

  return placements;
}
