// SPDX-License-Identifier: GPL-3.0-or-later
// How an mdadm level lays out files (docs/design/redesign-raid.md 1.1): a column per disk, a block per
// piece of a file, the same letter twice for a copy, P and Q for parity. Drawn at (x, y) inside an
// SVG: the level's glyph on its choice card, and over the bracket of the array picture. The geometry is
// Add storage's way glyph, so the two read alike. Decorative.
import { GLYPH_SCALE } from "../../filesystems/storagePicture.ts";
import {
  LEVEL_COLUMN,
  LEVEL_GAP,
  LEVEL_TALL,
  type LevelBlock,
  levelBlocks,
  levelWidth,
} from "../../raid/arrayPicture.ts";
import type { KnownLevel } from "../../raid/raidModel.ts";

export function LevelBlocks({
  level,
  rows: given,
  disks,
  x = 0,
  y = 0,
}: {
  level?: KnownLevel;
  /** The blocks to draw instead of a level's: a ZFS layout's (zfs/poolPicture.ts). */
  rows?: (LevelBlock | null)[][] | null;
  disks: number;
  x?: number;
  y?: number;
}) {
  const rows = given ?? (level ? levelBlocks(level, disks) : []);
  return (
    <g transform={`translate(${String(x)} ${String(y)})`}>
      {Array.from({ length: disks }, (_, d) => {
        const left = d * (LEVEL_COLUMN + LEVEL_GAP);
        return (
          <g key={`disk-${String(d)}`}>
            <rect
              x={left + 0.75}
              y={0.75}
              width={LEVEL_COLUMN - 1.5}
              height={LEVEL_TALL - 1.5}
              rx={3}
              className="fill-surface stroke-art-line stroke-[1.5]"
            />
            {rows.map((row, r) => {
              const block = row[d];
              return block ? (
                <g key={`row-${String(r)}`}>
                  <rect
                    x={left + 2.5}
                    y={4 + r * 11.5}
                    width={LEVEL_COLUMN - 5}
                    height={9}
                    rx={1.5}
                    className={
                      block.parity
                        ? "fill-none stroke-art-line stroke-1 [stroke-dasharray:2_1.5]"
                        : "fill-art-surface stroke-trace stroke-1"
                    }
                  />
                  <text
                    x={left + LEVEL_COLUMN / 2}
                    y={11 + r * 11.5}
                    textAnchor="middle"
                    className={
                      block.parity
                        ? "fill-muted-foreground font-sans text-[7px] font-semibold"
                        : "fill-foreground font-sans text-[7px] font-semibold"
                    }
                  >
                    {block.letter}
                  </text>
                </g>
              ) : null;
            })}
          </g>
        );
      })}
    </g>
  );
}

/** A level on its own, for its choice card: as many disks as are ticked, within the level's range. */
export function LevelGlyph({
  level,
  disks,
}: {
  level: KnownLevel;
  disks: number;
}) {
  const w = levelWidth(disks);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={w * GLYPH_SCALE}
      height={LEVEL_TALL * GLYPH_SCALE}
      viewBox={`0 0 ${String(w)} ${String(LEVEL_TALL)}`}
      className="block overflow-visible"
    >
      <LevelBlocks level={level} disks={disks} />
    </svg>
  );
}
