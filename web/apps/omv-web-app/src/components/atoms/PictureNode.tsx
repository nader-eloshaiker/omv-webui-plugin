// SPDX-License-Identifier: GPL-3.0-or-later
// A node of an outcome picture (rethink 3.2; redesign-add-storage 1.4): the thing's icon on a plate.
// "on" is solid, a thing the answers make; "new" is dashed, a thing still to be named or chosen; "off"
// is dashed and faint, a thing the form only leads to. Decorative, inside an aria-hidden picture.
import { cn, Icon, type IconName } from "@atrium-ui/react-ui-components";

export function PictureNode({
  x,
  y,
  w,
  h,
  icon,
  state,
}: {
  /** The centre. */
  x: number;
  y: number;
  w: number;
  h: number;
  icon: IconName;
  state: "new" | "off" | "on";
}) {
  return (
    <g data-state={state}>
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={10}
        className={cn(
          "stroke-[1.5] transition-[fill,stroke] duration-base ease-standard",
          state === "on" && "fill-art-surface stroke-art-line",
          state === "new" &&
            "fill-transparent stroke-tertiary-foreground [stroke-dasharray:5_4]",
          state === "off" &&
            "fill-transparent stroke-art-faint [stroke-dasharray:3_3]",
        )}
      />
      <g
        transform={`translate(${String(x - 10)} ${String(y - 10)})`}
        className={cn(
          "transition-colors duration-base ease-standard",
          state === "on" ? "text-foreground" : "text-tertiary-foreground",
        )}
      >
        <Icon name={icon} size={20} motion="none" />
      </g>
    </g>
  );
}
