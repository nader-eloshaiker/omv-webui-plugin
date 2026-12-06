// SPDX-License-Identifier: GPL-3.0-or-later
// The NFS reach glyph (redesign-shares 3.5, rethink 5.5): who a Linux entry lets in, drawn small beside
// its words: one screen for one computer, a row of screens in a bracket for a network, screens fading
// past the edge for any computer. Decorative: the words beside it say the same.
export type NfsGlyphReach = "one" | "home" | "any";

function Screen({ x, opacity = 1 }: { x: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={6} width={9} height={7} rx={1.5} />
      <path d={`M ${String(x + 2.5)} 16 H ${String(x + 6.5)}`} />
    </g>
  );
}

export function NfsReachGlyph({ reach }: { reach: NfsGlyphReach }) {
  return (
    <svg
      viewBox="0 0 44 22"
      width={44}
      height={22}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      className={`shrink-0 ${reach === "any" ? "text-warning-stroke" : "text-muted-foreground"}`}
    >
      {reach === "one" ? <Screen x={17} /> : null}
      {reach === "home" ? (
        <>
          <path d="M 4 3 V 19 M 4 3 H 7 M 4 19 H 7 M 40 3 V 19 M 40 3 H 37 M 40 19 H 37" />
          <Screen x={8} />
          <Screen x={17.5} />
          <Screen x={27} />
        </>
      ) : null}
      {reach === "any" ? (
        <>
          <Screen x={2} />
          <Screen x={12} opacity={0.8} />
          <Screen x={22} opacity={0.55} />
          <Screen x={32} opacity={0.3} />
        </>
      ) : null}
    </svg>
  );
}
