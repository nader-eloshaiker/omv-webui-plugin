// SPDX-License-Identifier: GPL-3.0-or-later
// Before there is a shared folder (redesign-shares 2): a folder drawn as a dashed outline standing on
// a dashed drive, on a muted plate, as the RAID and ZFS lists draw their empty states. `muted` greys it
// further where no drive can hold a folder yet. Decorative: the words beside it say everything. Drawn
// as SVG from fixed geometry; no light, nothing moves (style guide 10).

const GHOST = "fill-none stroke-tertiary-foreground stroke-[1.5]";
const DASH = "[stroke-dasharray:5_4]";

export function FolderGhostPicture({ muted = false }: { muted?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`max-w-full flex-none rounded-lg bg-muted px-8 pt-6 pb-5 ${muted ? "opacity-60" : ""}`}
    >
      <svg
        width="168"
        height="112"
        viewBox="0 0 168 112"
        className="block h-auto max-w-full"
      >
        {/* The folder, its tab on the left. */}
        <path
          d="M47 18.75H65.5L71.5 24.75H121a4 4 0 0 1 4 4V67a4 4 0 0 1-4 4H47a4 4 0 0 1-4-4V22.75a4 4 0 0 1 4-4Z"
          className={`${GHOST} ${DASH}`}
        />
        {/* It stands on the drive its files are kept on. */}
        <path d="M84 71.75V81.25" className={`${GHOST} ${DASH}`} />
        <rect
          x="20.75"
          y="81.75"
          width="126.5"
          height="24.5"
          rx="4"
          className={`${GHOST} ${DASH}`}
        />
        <path d="M32 94h34" className={`${GHOST} ${DASH}`} />
      </svg>
    </div>
  );
}
