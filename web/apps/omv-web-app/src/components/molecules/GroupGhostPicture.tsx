// SPDX-License-Identifier: GPL-3.0-or-later
// Before there is a group (redesign-users 5): a ghost group of two people beside a ghost folder, joined
// by the dotted "not yet" line, on a muted plate, as the shared folders list draws its empty state.
// Decorative: the words beside it say everything. Drawn as SVG from fixed geometry; nothing moves.

const GHOST = "fill-none stroke-tertiary-foreground stroke-[1.5]";
const DASH = "[stroke-dasharray:5_4]";

export function GroupGhostPicture() {
  return (
    <div
      aria-hidden="true"
      className="max-w-full flex-none rounded-lg bg-muted px-8 pt-6 pb-5"
    >
      <svg
        width="232"
        height="112"
        viewBox="0 0 232 112"
        className="block h-auto max-w-full"
      >
        {/* The group: two people on one plate. */}
        <rect
          x="14"
          y="22"
          width="104"
          height="68"
          rx="12"
          className={`${GHOST} ${DASH}`}
        />
        <circle cx="48" cy="46" r="8" className={`${GHOST} ${DASH}`} />
        <path
          d="M34 78V75a12 12 0 0 1 12-12h4a12 12 0 0 1 12 12v3"
          className={`${GHOST} ${DASH}`}
        />
        <circle cx="84" cy="46" r="8" className={`${GHOST} ${DASH}`} />
        <path
          d="M70 78V75a12 12 0 0 1 12-12h4a12 12 0 0 1 12 12v3"
          className={`${GHOST} ${DASH}`}
        />
        {/* Not joined yet. */}
        <path d="M118 56H150" className={`${GHOST} [stroke-dasharray:2_4]`} />
        {/* The folder it will open. */}
        <path
          d="M158 40.5H172L176.5 45H214a3.5 3.5 0 0 1 3.5 3.5V70a3.5 3.5 0 0 1-3.5 3.5H158a3.5 3.5 0 0 1-3.5-3.5V44a3.5 3.5 0 0 1 3.5-3.5Z"
          className={`${GHOST} ${DASH}`}
        />
      </svg>
    </div>
  );
}
