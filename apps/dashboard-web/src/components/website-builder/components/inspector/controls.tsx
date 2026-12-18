import React from 'react';
import type { StyleProperties } from '../../types/builder';

// ---------------------------------------------------------------------------
// controls.tsx — the small shared inspector controls. Inspector panels used
// to hand-copy these grids; ONE implementation keeps their behavior identical
// everywhere (LayoutSection's 4-way node padding, AdvancedSection's
// top/bottom section padding).
// ---------------------------------------------------------------------------

export type PaddingSide = keyof Pick<
  StyleProperties,
  'paddingTop' | 'paddingRight' | 'paddingBottom' | 'paddingLeft'
>;

export const ALL_PADDING_SIDES: readonly PaddingSide[] = [
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
] as const;

const DEFAULT_SIDE_LABELS: Record<PaddingSide, string> = {
  paddingTop: 'أعلى',
  paddingRight: 'يمين',
  paddingBottom: 'أسفل',
  paddingLeft: 'يسار',
};

interface PaddingGridProps {
  sides: readonly PaddingSide[];
  getStyle: (side: PaddingSide) => string | undefined;
  onStyleChange: (side: PaddingSide, value: string) => void;
  /** Arabic labels per side; defaults match the Layout grid wording. */
  sideLabels?: Partial<Record<PaddingSide, string>>;
  /** Value shown when the style is unset (AdvancedSection shows defaults). */
  getFallback?: (side: PaddingSide) => string;
  inputClassName?: string;
}

export const PaddingGrid: React.FC<PaddingGridProps> = ({
  sides,
  getStyle,
  onStyleChange,
  sideLabels,
  getFallback,
  inputClassName = 'w-full bg-slate-50 border border-slate-200 rounded p-1 text-center font-mono text-[11px]',
}) => (
  <div
    className="grid gap-1.5 text-xs"
    style={{ gridTemplateColumns: `repeat(${sides.length}, minmax(0, 1fr))` }}
  >
    {sides.map((side) => (
      <div key={side}>
        <label className="text-[9px] text-slate-400 text-center block">
          {sideLabels?.[side] ?? DEFAULT_SIDE_LABELS[side]}
        </label>
        <input
          type="text"
          value={getStyle(side) || getFallback?.(side) || ''}
          onChange={(e) => onStyleChange(side, e.target.value)}
          placeholder="16px"
          className={inputClassName}
        />
      </div>
    ))}
  </div>
);
