// SPDX-License-Identifier: GPL-3.0-or-later
// How a way of combining disks lays out files (redesign-add-storage 1.3): a column per disk, a block
// per piece of a file, the same letter twice for a copy. Drawn at (x, y) inside an SVG: the way's
// glyph on its card and the band of the outcome picture. Decorative.
import type { BtrfsProfile } from "../../filesystems/storageChoices.ts";
import {
  WAY_COLUMN,
  WAY_GAP,
  WAY_TALL,
  wayBlocks,
} from "../../filesystems/storagePicture.ts";

export function WayBlocks({
  way,
  disks,
  x = 0,
  y = 0,
}: {
  way: BtrfsProfile;
  disks: number;
  x?: number;
  y?: number;
}) {
  const rows = wayBlocks(way, disks);
  return (
    <g transform={`translate(${String(x)} ${String(y)})`}>
      {Array.from({ length: disks }, (_, d) => {
        const left = d * (WAY_COLUMN + WAY_GAP);
        return (
          <g key={`disk-${String(d)}`}>
            <rect
              x={left + 0.75}
              y={0.75}
              width={WAY_COLUMN - 1.5}
              height={WAY_TALL - 1.5}
              rx={3}
              className="fill-surface stroke-art-line stroke-[1.5]"
            />
            {rows.map((row, r) => {
              const letter = row[d];
              return letter ? (
                <g key={`row-${String(r)}`}>
                  <rect
                    x={left + 2.5}
                    y={4 + r * 11.5}
                    width={WAY_COLUMN - 5}
                    height={9}
                    rx={1.5}
                    className="fill-art-surface stroke-trace stroke-1"
                  />
                  <text
                    x={left + WAY_COLUMN / 2}
                    y={11 + r * 11.5}
                    textAnchor="middle"
                    className="fill-foreground font-sans text-[7px] font-semibold"
                  >
                    {letter}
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
