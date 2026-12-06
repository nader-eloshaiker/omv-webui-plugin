// SPDX-License-Identifier: GPL-3.0-or-later
// The copy job prototypes' glyphs, in the library's stroke style (style guide 5.2): currentColor, a
// 1.75 stroke at 24, round caps and joins. JSX from fixed geometry, never an SVG string (UI-2).
// Decorative: the words beside each say what it is. Development only (UI-11); the library's icon set
// takes the copy job icon when the picture moves there (redesign-services 12).

/** A folder: its tab raised at the top left, the body under it. */
function folderPath(x: number, y: number, w: number, h: number): string {
  const r = 1;
  const n = (v: number) => String(Math.round(v * 100) / 100);
  return (
    `M${n(x + r)} ${n(y)}H${n(x + 3)}l1.6 2H${n(x + w - r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r)}` +
    `V${n(y + h - r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}H${n(x + r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}` +
    `V${n(y + r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}Z`
  );
}

/** The copy job (rethink 5.3): folder, arrow, folder, the way CopyPicture reads. */
export function CopyJobIcon({
  size = 24,
  className,
}: {
  size?: 16 | 20 | 24;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={(1.75 * 24) / size}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `lzj-icon ${className}` : "lzj-icon"}
    >
      <path d={folderPath(1, 7.5, 7, 8)} />
      <path d="M10 12.5h4.25M12.5 10.5l2 2-2 2" />
      <path d={folderPath(16, 7.5, 7, 8)} />
    </svg>
  );
}

/** Another computer: a screen on its stand, drawn at 20 inside a picture's plate. */
export function ComputerGlyph({ x = 0, y = 0 }: { x?: number; y?: number }) {
  return (
    <g
      transform={`translate(${String(x)} ${String(y)})`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x={1.5} y={2.5} width={17} height={11.5} rx={1.6} />
      <path d="M10 14v3.25M6.5 17.5h7" />
    </g>
  );
}

/** The clock of the schedule chip, 12 across. */
export function ClockGlyph({ x, y }: { x: number; y: number }) {
  return (
    <g
      transform={`translate(${String(x)} ${String(y)})`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx={6} cy={6} r={5.25} />
      <path d="M6 3.25V6l1.9 1.3" />
    </g>
  );
}

/** The warning triangle on the chip of a job that does trial runs only, 12 across. */
export function WarnGlyph({ x, y }: { x: number; y: number }) {
  return (
    <g
      transform={`translate(${String(x)} ${String(y)})`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 1.2 11.2 10.6H.8Z" />
      <path d="M6 4.6v2.4M6 8.9v.05" />
    </g>
  );
}

/**
 * One file, 12 by 14: a page with its corner folded. `struck` crosses it in the warning stroke (the
 * files a job deletes); the struck line is a separate path so the CSS can draw it in its own ink.
 */
export function FileGlyph({
  x,
  y,
  struck = false,
}: {
  x: number;
  y: number;
  struck?: boolean;
}) {
  return (
    <g
      transform={`translate(${String(x)} ${String(y)})`}
      className="lzj-file"
      data-struck={struck || undefined}
    >
      <path
        className="lzj-file-page"
        d="M2.25 .75h5.25l3.25 3.25v8.5a.75.75 0 0 1-.75.75H2.25a.75.75 0 0 1-.75-.75V1.5a.75.75 0 0 1 .75-.75Z"
      />
      <path className="lzj-file-page" d="M7.5 .75V4h3.25" />
      {struck ? (
        <path className="lzj-file-strike" d="M-.5 13.5 12.5 .5" />
      ) : null}
    </g>
  );
}
