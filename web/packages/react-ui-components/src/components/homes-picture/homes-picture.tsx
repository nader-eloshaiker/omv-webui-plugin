// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";
import { fit, type Point, through } from "../picture-parts/picture-geometry";
import {
  Chip,
  Cut,
  PictureLine,
  PictureWords,
  PlateNode,
} from "../picture-parts/picture-parts";

interface HomesPictureProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "aria-hidden"
> {
  /**
   * The shared folder that holds the home folders, and its drive under it ("Homes", "Data drive").
   * `name` empty: none chosen yet, `placeholder` drawn dashed ("A shared folder").
   */
  folder: { name: string; drive?: string; placeholder?: string };
  /** One home folder per person, by name, in the list's order. Up to three are drawn, then `more`. */
  people: readonly string[];
  /** After three people: "and 3 more". */
  more?: string;
  /**
   * `on`: a bracket to one home folder per person, each with its lock. `off`: the home folders dashed
   * and faded, the bracket a track, `offWords` over it. `broken`: the line cut at the folder with the
   * critical mark and `breakWords` over the cut, everything after it faded.
   */
  state: "on" | "off" | "broken";
  /** Over the bracket while off: "Home folders are off". */
  offWords?: string;
  /** Over the cut, one or two lines: ["Not", "mounted"]. */
  breakWords?: readonly string[];
}

const MOST = 3;
const W = 330;

/** The small lock on a home folder: only that person can open it. */
function Lock({ at }: { at: Point }) {
  const { x, y } = at;
  return (
    <g data-part="lock">
      {/* On the ground the picture stands on (a `Panel` names it in --ground). */}
      <circle
        cx={x}
        cy={y}
        r={7.5}
        className="fill-[var(--ground,var(--theme-page))] stroke-art-line stroke-1"
      />
      <rect
        x={x - 3.5}
        y={y - 1}
        width={7}
        height={5.5}
        rx={1.2}
        className="fill-muted-foreground"
      />
      <path
        d={`M ${String(x - 2)} ${String(y - 1)} V ${String(y - 2.6)} A 2 2 0 0 1 ${String(x + 2)} ${String(y - 2.6)} V ${String(y - 1)}`}
        className="fill-none stroke-muted-foreground stroke-[1.3]"
      />
    </g>
  );
}

/**
 * Home folders (redesign-users 1.3): the shared folder that holds them on its plate, with its drive
 * under it, and a bracket of straight connectors to one home folder per person (the folder with a
 * house roofline), each with a small lock: only they can open it. Off: the home folders dashed and
 * faded, the bracket a track, the off words over it. The folder not reachable: the line cut at the
 * folder with the critical mark and its reason, as the reach picture cuts. A connector draws along its
 * length when home folders are turned on, crossfading under reduced motion.
 *
 * Decorative (`aria-hidden`): the answer says everything it shows. Every word comes in through props.
 * JSX from props, never an SVG string (UI-2).
 */
function HomesPicture({
  folder,
  people,
  more,
  state,
  offWords,
  breakWords = [],
  className,
  ...props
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
  const reaches = state !== "off";
  const chosen = folder.name !== "";
  const after = state === "broken" ? "opacity-40" : undefined;
  return (
    <div
      data-slot="homes-picture"
      data-state={state}
      className={cn("w-full min-w-0", className)}
      {...props}
      aria-hidden="true"
    >
      <svg
        viewBox={`0 0 ${String(W)} ${String(h)}`}
        focusable="false"
        className="mx-auto block h-auto w-full max-w-[24rem] overflow-visible font-sans"
      >
        <g className={after}>
          <PictureLine
            d={through({ x: node.x + 30, y: mid }, { x: tx, y: mid })}
            on={reaches}
          />
          {rows > 1 ? (
            <PictureLine
              d={through({ x: tx, y: first }, { x: tx, y: last })}
              on={reaches}
            />
          ) : null}
          {ys.map((y, i) => (
            <PictureLine
              key={y}
              d={through({ x: tx, y }, { x: cx - 18, y })}
              on={reaches}
              index={i}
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
        <PictureWords
          at={{ x: node.x, y: mid + 25 + 17 }}
          kind="name"
          tone={chosen ? "plain" : "placeholder"}
        >
          {fit(chosen ? folder.name : (folder.placeholder ?? ""), 16)}
        </PictureWords>
        {folder.drive ? (
          <PictureWords at={{ x: node.x, y: mid + 25 + 31 }} kind="fact">
            {fit(folder.drive, 16)}
          </PictureWords>
        ) : null}

        {state === "off" && offWords ? (
          <PictureWords
            at={{ x: tx, y: first - 26 }}
            kind="label"
            anchor="start"
            tone="muted"
          >
            {offWords}
          </PictureWords>
        ) : null}

        <g data-part="homes" className={state === "off" ? "opacity-55" : after}>
          {shown.map((name, i) => {
            const at = { x: cx, y: ys[i] ?? top };
            return (
              <g key={name} data-part="home">
                <Chip
                  at={at}
                  icon="home-folder"
                  size="large"
                  state={reaches ? "on" : "off"}
                />
                <Lock at={{ x: at.x + 17, y: at.y + 13 }} />
                <PictureWords
                  at={{ x: at.x + 32, y: at.y + 4 }}
                  kind="name"
                  anchor="start"
                >
                  {fit(name, 14)}
                </PictureWords>
              </g>
            );
          })}
          {hasMore ? (
            <PictureWords
              at={{ x: cx - 18, y: last + 38 }}
              kind="fact"
              anchor="start"
            >
              {more}
            </PictureWords>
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

export { HomesPicture };
export type { HomesPictureProps };
