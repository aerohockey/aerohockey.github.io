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
}

type ConcreteSize = Exclude<HomeGridSize, 'auto'>;
type ConcreteOffsetY = Exclude<HomeGridOffsetY, 'auto'>;

interface EditorialSlot {
  anchor: 'start' | 'end';
  col: number;
  defaultSize: ConcreteSize;
  defaultOffsetY: ConcreteOffsetY;
}

const GRID_COLUMNS = 24;
const MIN_AUTO_PAIR_GAP = 4;

// 6-slot repeating asymmetric rhythm (3 staggered 2-card spreads).
// Right-side slots anchor by end column so pairs keep balanced breathing room
// across the full 24-column canvas regardless of cover aspect ratios.
const EDITORIAL_SLOTS: readonly EditorialSlot[] = [
  { anchor: 'start', col: 2, defaultSize: 'md', defaultOffsetY: 'none' },
  { anchor: 'end', col: 22, defaultSize: 'md', defaultOffsetY: 'md' },
  { anchor: 'start', col: 1, defaultSize: 'md', defaultOffsetY: 'none' },
  { anchor: 'end', col: 23, defaultSize: 'md', defaultOffsetY: 'lg' },
  { anchor: 'start', col: 4, defaultSize: 'lg', defaultOffsetY: 'none' },
  { anchor: 'end', col: 24, defaultSize: 'sm', defaultOffsetY: 'sm' },
];

const COLUMN_PRESETS: Record<Exclude<HomeGridColumn, 'auto'>, number> = {
  left: 1,
  'left-inset': 3,
  center: 9,
  'right-inset': 14,
  right: 17,
};

const OFFSET_Y_CSS: Record<ConcreteOffsetY, string> = {
  none: '0px',
  sm: 'clamp(28px, 3vw, 56px)',
  md: 'clamp(52px, 5.2vw, 96px)',
  lg: 'clamp(80px, 7.5vw, 140px)',
};

const SPAN_BY_ORIENTATION: Record<
  'portrait' | 'square' | 'landscape' | 'widescreen',
  Record<ConcreteSize, number>
> = {
  portrait: { sm: 5, md: 6, lg: 7 },
  square: { sm: 5, md: 6, lg: 7 },
  landscape: { sm: 6, md: 8, lg: 9 },
  widescreen: { sm: 7, md: 9, lg: 11 },
};

function getOpticalColSpan(aspect: CoverAspect, size: ConcreteSize): number {
  const ratio = COVER_ASPECT_RATIOS[aspect] ?? 1;
  if (ratio < 0.9) return SPAN_BY_ORIENTATION.portrait[size];
  if (ratio <= 1.15) return SPAN_BY_ORIENTATION.square[size];
  if (ratio < 1.65) return SPAN_BY_ORIENTATION.landscape[size];
  return SPAN_BY_ORIENTATION.widescreen[size];
}

function resolveItemPosition(
  item: HomeGridItemInput,
  index: number
): Omit<HomeGridPlacement, 'gridRow'> {
  const slot = EDITORIAL_SLOTS[index % EDITORIAL_SLOTS.length];
  const cfg = item.homeGrid;

  const size: ConcreteSize =
    cfg?.size && cfg.size !== 'auto' ? cfg.size : slot.defaultSize;
  const colSpan = getOpticalColSpan(item.coverAspect, size);

  const rawColStart =
    cfg?.column && cfg.column !== 'auto'
      ? COLUMN_PRESETS[cfg.column]
      : slot.anchor === 'end'
        ? slot.col + 1 - colSpan
        : slot.col;
  const colStart = Math.max(1, Math.min(rawColStart, GRID_COLUMNS + 1 - colSpan));

  const offsetY: ConcreteOffsetY =
    cfg?.offsetY && cfg.offsetY !== 'auto' ? cfg.offsetY : slot.defaultOffsetY;

  return {
    colStart,
    colSpan,
    offsetYCss: OFFSET_Y_CSS[offsetY],
  };
}

export function computeHomeGridLayout(
  items: readonly HomeGridItemInput[]
): HomeGridPlacement[] {
  const placements: HomeGridPlacement[] = new Array(items.length);
  let currentRow = 1;

  for (let i = 0; i < items.length; i += 2) {
    const first = resolveItemPosition(items[i], i);
    placements[i] = { ...first, gridRow: currentRow };

    if (i + 1 < items.length) {
      const secondCfg = items[i + 1].homeGrid;
      const second = resolveItemPosition(items[i + 1], i + 1);
      const firstEnd = first.colStart + first.colSpan;

      const isSecondAutoColumn = !secondCfg?.column || secondCfg.column === 'auto';
      if (isSecondAutoColumn) {
        const minSecondStart = firstEnd + MIN_AUTO_PAIR_GAP;
        second.colStart = Math.max(
          1,
          Math.min(
            Math.max(second.colStart, minSecondStart),
            GRID_COLUMNS + 1 - second.colSpan
          )
        );
      }

      const secondEnd = second.colStart + second.colSpan;
      const collides = firstEnd > second.colStart && secondEnd > first.colStart;

      if (collides) {
        currentRow += 1;
      }

      placements[i + 1] = { ...second, gridRow: currentRow };
    }

    currentRow += 1;
  }

  return placements;
}
