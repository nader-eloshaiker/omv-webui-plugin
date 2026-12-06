// SPDX-License-Identifier: GPL-3.0-or-later
// Before there is anybody (redesign-users 2): a ghost person beside a ghost folder, joined by the
// dotted "not yet" line, on a muted plate, as the shared folders list draws its empty state.
// Decorative: the words beside it say everything. Drawn as SVG from fixed geometry; nothing moves.

const GHOST = "fill-none stroke-tertiary-foreground stroke-[1.5]";
const DASH = "[stroke-dasharray:5_4]";

export function PersonGhostPicture() {
  return (
    <div
      aria-hidden="true"
      className="max-w-full flex-none rounded-lg bg-muted px-8 pt-6 pb-5"
    >
      <svg
        width="200"
        height="112"
        viewBox="0 0 200 112"
        className="block h-auto max-w-full"
      >
        {/* The person: a head and shoulders in a round frame. */}
        <circle cx="48" cy="56" r="32" className={`${GHOST} ${DASH}`} />
        <circle cx="48" cy="47" r="9" className={`${GHOST} ${DASH}`} />
        <path
          d="M30 76V73a12 12 0 0 1 12-12h12a12 12 0 0 1 12 12v3"
          className={`${GHOST} ${DASH}`}
        />
        {/* Not joined yet. */}
        <path d="M84 56H118" className={`${GHOST} [stroke-dasharray:2_4]`} />
        {/* The folder they will open, its tab on the left. */}
        <path
          d="M126 38.75H141L146 43.75H180a4 4 0 0 1 4 4V74a4 4 0 0 1-4 4H126a4 4 0 0 1-4-4V42.75a4 4 0 0 1 4-4Z"
          className={`${GHOST} ${DASH}`}
        />
      </svg>
    </div>
  );
}
