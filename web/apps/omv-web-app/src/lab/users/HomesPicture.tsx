// SPDX-License-Identifier: GPL-3.0-or-later
// HomesPicture: home folders (docs/design/redesign-users.md 1.3). The shared folder that holds them on
// its plate with its drive under it, and a bracket of straight connectors to one home-folder chip per
// person, each with a small lock: only they can open it. Off: the chips dashed and faded, the bracket a
// track, "Home folders are off" over it. The folder not OK (users 12.7): the line cut at the folder
// with the critical mark and its reason, as the reach picture cuts. Development only (UI-11).
//
// Decorative (aria-hidden): the answer says everything it shows. Every word comes in through props
// (UI-2). The home-folder icon (rethink 5.3, a folder with a house roofline) is not in the library's
// set yet: `HomeFolderGlyph` draws it here on the set's 24 grid, outline and plane as the set does.
import { Cut } from "../forms/LineageStrip.tsx";
import { Chip, Link, PlateNode, Words } from "./groupDrawing.tsx";
import { fit, type Point, through } from "./groupGeometry.ts";

/**
 * A folder with a house roofline on its front (rethink 5.3): the set's folder outline, its front as
 * the plane, and the house in the outline's stroke. `currentColor`, 1.75px at 24.
 */
export function HomeFolderGlyph({
  size = 20,
  className,
}: {
  size?: 16 | 20 | 24;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75 * (24 / size)}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
      className={className ? `lg-glyph ${className}` : "lg-glyph"}
    >
      <path
        className="lg-glyph-plane"
        d="M2.5 8.1H21.5V18A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18Z"
      />
      <path d="M2.5 18V6A1.5 1.5 0 0 1 4 4.5H5.9L7.4 6.1H20A1.5 1.5 0 0 1 21.5 7.6V18A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18Z" />
      <path d="M8 14 12 10.6 16 14M9.6 12.7V17H14.4V12.7" />
    </svg>
  );
}

/** The small lock on a home folder's chip: only that person can open it. */
function Lock({ at }: { at: Point }) {
  const { x, y } = at;
  return (
    <g className="lg-lock">
      <circle className="lg-lock-ground" cx={x} cy={y} r={7.5} />
      <rect
        className="lg-lock-body"
        x={x - 3.5}
        y={y - 1}
        width={7}
        height={5.5}
        rx={1.2}
      />
      <path
        className="lg-lock-shackle"
        d={`M ${String(x - 2)} ${String(y - 1)} V ${String(y - 2.6)} A 2 2 0 0 1 ${String(x + 2)} ${String(y - 2.6)} V ${String(y - 1)}`}
      />
    </g>
  );
}

export interface HomesPictureProps {
  /** The shared folder that holds them, and its drive. `name` empty: none chosen yet, `placeholder` drawn. */
  folder: { name: string; drive?: string; placeholder?: string };
  /** One chip per person, in the list's order. Up to three are drawn, then `more`. */
  people: readonly string[];
  /** "and 3 more". */
  more?: string;
  /** `on`; `off` with `offWords` over the bracket; `broken` with `breakWords` over the cut. */
  state: "on" | "off" | "broken";
  offWords?: string;
  breakWords?: readonly string[];
}

const MOST = 3;
const W = 330;

export function HomesPicture({
  folder,
  people,
  more,
  state,
  offWords,
  breakWords = [],
}: HomesPictureProps) {
  const shown = people.slice(0, MOST);
  const rows = Math.max(1, shown.length);
  const top = 50;
  const ys = Array.from({ length: rows }, (_, i) => top + i * 40);
  const first = ys[0] ?? top;
  const last = ys[rows - 1] ?? top;
  const mid = (first + last) / 2;
  const node = { x: 48, y: mid };
  const tx = 136;
  const cx = 168;
  const hasMore = people.length > MOST && more !== undefined;
  const h = Math.max(mid + 66, last + (hasMore ? 44 : 26));
  const on = state === "on";
  const chosen = folder.name !== "";
  const after = state === "broken" ? "lg-faded" : undefined;
  return (
    <div className="lg-pic lg-homes" aria-hidden="true">
      <svg
        viewBox={`0 0 ${String(W)} ${String(h)}`}
        className="lg-svg"
        data-orient="row"
        focusable="false"
      >
        <g className={after}>
          <Link
            d={through({ x: node.x + 30, y: mid }, { x: tx, y: mid })}
            on={on || state === "broken"}
          />
          {rows > 1 ? (
            <Link
              d={through({ x: tx, y: first }, { x: tx, y: last })}
              on={on || state === "broken"}
            />
          ) : null}
          {ys.map((y) => (
            <Link
              key={y}
              d={through({ x: tx, y }, { x: cx - 18, y })}
              on={on || state === "broken"}
            />
          ))}
        </g>

        <PlateNode
          at={node}
          w={60}
          h={50}
          icon="shared-folder"
          state={chosen ? "on" : "new"}
        />
        <Words
          at={{ x: node.x, y: mid + 25 + 17 }}
          kind="name"
          tone={chosen ? "plain" : "placeholder"}
        >
          {fit(chosen ? folder.name : (folder.placeholder ?? ""), 16)}
        </Words>
        {folder.drive ? (
          <Words at={{ x: node.x, y: mid + 25 + 31 }} kind="fact">
            {fit(folder.drive, 16)}
          </Words>
        ) : null}

        {state === "off" && offWords ? (
          <Words
            at={{ x: tx, y: first - 26 }}
            kind="label"
            anchor="start"
            tone="muted"
          >
            {offWords}
          </Words>
        ) : null}

        <g className={state === "off" ? "lg-off" : after} data-part="homes">
          {shown.map((name, i) => {
            const at = { x: cx, y: ys[i] ?? top };
            return (
              <g key={name}>
                <Chip
                  at={at}
                  size="large"
                  state={on || state === "broken" ? "on" : "off"}
                >
                  <HomeFolderGlyph size={20} />
                </Chip>
                <Lock at={{ x: at.x + 17, y: at.y + 13 }} />
                <Words
                  at={{ x: at.x + 32, y: at.y + 4 }}
                  kind="name"
                  anchor="start"
                >
                  {fit(name, 14)}
                </Words>
              </g>
            );
          })}
          {hasMore ? (
            <Words at={{ x: cx - 18, y: last + 38 }} kind="fact" anchor="start">
              {more}
            </Words>
          ) : null}
        </g>

        {state === "broken" ? (
          <Cut
            at={{ x: (node.x + 30 + tx) / 2, y: mid }}
            tone="critical"
            words={breakWords}
            place="above"
          />
        ) : null}
      </svg>
    </div>
  );
}
