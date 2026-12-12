import { useId } from "react";

interface TapeBarProps {
  /** Share of the full length still paid for, 0–1. */
  keep: number;
  /** Share cut off by this step, 0–1, drawn just after `keep`. Defaults to everything else. */
  cut?: number;
}

const percent = (share: number) => `${Math.min(1, Math.max(0, share)) * 100}%`;

/**
 * A strip of tape measure: yellow is what you still pay, the hatched piece is
 * what was trimmed off. Decorative: the numbers are always in text beside it.
 */
export function TapeBar({ keep, cut = 1 - keep }: TapeBarProps) {
  const id = useId();
  const ticks = `${id}-ticks`;
  const hatch = `${id}-hatch`;

  return (
    <svg aria-hidden="true" className="block h-7 w-full overflow-visible" focusable="false">
      <defs>
        <pattern id={ticks} width="40" height="28" patternUnits="userSpaceOnUse">
          <path d="M8.5 28v-6M16.5 28v-6M24.5 28v-6M32.5 28v-6M39.5 28v-11" stroke="#17202a" strokeWidth="1" />
        </pattern>
        <pattern id={hatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0.75 0v7" className="stroke-offcut" strokeWidth="1.5" />
        </pattern>
      </defs>
      {cut > 0 && (
        <rect
          x={percent(keep)}
          width={percent(cut)}
          height="28"
          fill={`url(#${hatch})`}
          className="stroke-offcut"
          strokeWidth="1"
        />
      )}
      <rect width={percent(keep)} height="28" className="fill-tape stroke-ink" strokeWidth="1" />
      <rect width={percent(keep)} height="28" fill={`url(#${ticks})`} />
    </svg>
  );
}
