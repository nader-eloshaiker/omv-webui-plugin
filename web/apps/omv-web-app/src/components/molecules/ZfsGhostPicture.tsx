// SPDX-License-Identifier: GPL-3.0-or-later
// Before there is a pool (docs/design/redesign-zfs.md 2): two disks drawn as dashed outlines standing
// in a basin, on a muted plate. The ZFS list's empty state and the not-installed state; `muted` greys
// it further where ZFS cannot be used yet. Decorative: the words beside it say everything.
import { PoolPicture, type PoolGroup } from "./PoolPicture.tsx";

const GHOSTS: PoolGroup[] = [
  {
    layout: "mirror",
    members: [
      { id: "a", role: "working", shape: "disk" },
      { id: "b", role: "working", shape: "disk" },
    ],
  },
];

export function ZfsGhostPicture({ muted = false }: { muted?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`max-w-full flex-none rounded-lg bg-muted px-8 pt-7 pb-5 ${muted ? "opacity-60" : ""}`}
    >
      <PoolPicture groups={GHOSTS} ghost scale={1.4} />
    </div>
  );
}
