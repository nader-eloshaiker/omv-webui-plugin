// SPDX-License-Identifier: GPL-3.0-or-later
// A way of combining disks on its own, for its choice card (redesign-add-storage 1.3): the blocks it
// lays on two to four disks. Decorative: the card's words say what the way does.
import type { BtrfsProfile } from "../../filesystems/storageChoices.ts";
import {
  GLYPH_SCALE,
  glyphDisks,
  WAY_TALL,
  wayWidth,
} from "../../filesystems/storagePicture.ts";
import { WayBlocks } from "./WayBlocks.tsx";

export function WayGlyph({
  way,
  disks,
}: {
  way: BtrfsProfile;
  /** How many disks are ticked: the glyph draws as many, two to four. */
  disks: number;
}) {
  const n = glyphDisks(way, disks);
  const w = wayWidth(n);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={w * GLYPH_SCALE}
      height={WAY_TALL * GLYPH_SCALE}
      viewBox={`0 0 ${String(w)} ${String(WAY_TALL)}`}
      className="block overflow-visible"
    >
      <WayBlocks way={way} disks={n} />
    </svg>
  );
}
