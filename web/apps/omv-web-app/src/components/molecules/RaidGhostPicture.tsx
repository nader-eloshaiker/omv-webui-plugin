// SPDX-License-Identifier: GPL-3.0-or-later
// Before there is an array (redesign-raid 2): two disks drawn as dashed outlines joining into one
// bracket, on a muted plate. The RAID list's empty state and the not-installed state; `muted` greys it
// further where RAID cannot be used yet. Decorative: the words beside it say everything.
import type { PictureMember } from "../../raid/arrayPicture.ts";
import { ArrayPicture } from "./ArrayPicture.tsx";

const GHOSTS: PictureMember[] = [
  { id: "", role: "working", shape: "disk" },
  { id: "", role: "working", shape: "disk" },
];

export function RaidGhostPicture({ muted = false }: { muted?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`flex-none rounded-lg bg-muted px-7 pt-5 pb-3 ${muted ? "opacity-60" : ""}`}
    >
      <ArrayPicture level="raid1" members={GHOSTS} ghost scale={1.35} />
    </div>
  );
}
