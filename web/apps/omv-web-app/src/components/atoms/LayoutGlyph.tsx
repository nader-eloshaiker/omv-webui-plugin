// SPDX-License-Identifier: GPL-3.0-or-later
// A ZFS layout's glyph (docs/design/redesign-zfs.md 1.2): the RAID level glyph's columns and blocks
// for a pool's layout, so a mirror, RAID-Z1 to RAID-Z3 and a stripe read as their mdadm siblings do.
// For the create form's choice cards and the pools list. Decorative.
import { GLYPH_SCALE } from "../../filesystems/storagePicture.ts";
import { LEVEL_TALL, levelWidth } from "../../raid/arrayPicture.ts";
import { layoutBlocks, layoutGlyphDisks } from "../../zfs/poolPicture.ts";
import type { LayoutKey } from "../../zfs/zfsModel.ts";
import { LevelBlocks } from "./LevelBlocks.tsx";

export function LayoutGlyph({
  layout,
  disks,
  scale = GLYPH_SCALE,
}: {
  layout: LayoutKey;
  /** How many disks are ticked; the glyph keeps within the layout's range. */
  disks: number;
  /** The choice card's size by default; 1 in a table row. */
  scale?: number;
}) {
  const count = layoutGlyphDisks(layout, disks);
  const w = levelWidth(count);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={w * scale}
      height={LEVEL_TALL * scale}
      viewBox={`0 0 ${String(w)} ${String(LEVEL_TALL)}`}
      className="block flex-none overflow-visible"
    >
      <LevelBlocks rows={layoutBlocks(layout, count)} disks={count} />
    </svg>
  );
}
