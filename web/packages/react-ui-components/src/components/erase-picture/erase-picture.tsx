// SPDX-License-Identifier: GPL-3.0-or-later
import type * as React from "react";
import { cn } from "../../utils";
import { DrivePicture } from "../drive-picture/drive-picture";
import {
  drivePictureBox,
  type DrivePictureShape,
} from "../drive-picture/drive-picture-model";
import { Icon } from "../icon/icon";

/** A disk drawn as its kind (`DrivePicture`), or `array` for a RAID array, drawn as its icon. */
type ErasePictureKind = DrivePictureShape | "array";

const CELLS = 10;
const BLOCK_W = CELLS * 13 + 14;
const BLOCK_H = 48;
/** How many characters of `what` the block holds; the dialog's words say it in full. */
const FIT = 22;

function fit(text: string) {
  return text.length > FIT ? `${text.slice(0, FIT - 1)}…` : text;
}

interface ErasePictureProps extends Omit<
  React.ComponentProps<"svg">,
  "children" | "width" | "height" | "viewBox"
> {
  kind: ErasePictureKind;
  /**
   * What is on it now, set in the block: "old-pc, NTFS". When it holds nothing, the words that say
   * so: "Nothing found on it".
   */
  what: string;
  /** It holds something that is lost: the block is struck through and its cells empty once. */
  holds: boolean;
  /** `large` for one disk; `small` for a row of several. */
  size?: "large" | "small";
}

/**
 * What erasing loses (redesign-add-storage 1.5, in `DeletePicture`'s language): the disk drawn as its
 * kind and, beside it, what is on it as a block, struck through, whose cells are left blank. The cells
 * empty once, in answer to the dialog opening; at rest the drawing is the finished state. A disk that
 * holds nothing shows its blank block with the words that say so. Decorative: the dialog's words name
 * the disk and the loss. JSX from props, never an SVG string (UI-2).
 */
function ErasePicture({
  kind,
  what,
  holds,
  size = "large",
  className,
  ...props
}: ErasePictureProps) {
  const small = size === "small";
  const drive =
    kind === "array"
      ? { w: small ? 40 : 52, h: 44 }
      : drivePictureBox(kind, small ? "tile" : "large");
  const h = Math.max(small ? 56 : 72, drive.h);
  const blockX = drive.w + 16;
  const width = blockX + BLOCK_W + 2;
  const top = (h - BLOCK_H) / 2;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="erase-picture"
      data-holds={holds || undefined}
      width={width}
      height={h}
      viewBox={`0 0 ${String(width)} ${String(h)}`}
      className={cn(
        "block max-w-full flex-none overflow-visible font-sans",
        className,
      )}
      {...props}
    >
      {kind === "array" ? (
        <g>
          <rect
            x={1}
            y={(h - 44) / 2}
            width={drive.w - 2}
            height={44}
            rx={8}
            className="fill-art-surface stroke-art-line stroke-[1.5]"
          />
          <g
            transform={`translate(${String(drive.w / 2 - 10)} ${String(h / 2 - 10)})`}
          >
            <Icon name="raid-array" size={20} motion="none" />
          </g>
        </g>
      ) : (
        <DrivePicture
          kind={kind}
          size={small ? "tile" : "large"}
          x={0}
          y={(h - drive.h) / 2}
        />
      )}
      <path
        d={`M ${String(drive.w + 3)} ${String(h / 2)} H ${String(blockX - 2)}`}
        strokeDasharray="3 3"
        className="fill-none stroke-art-line stroke-[1.5]"
      />
      <rect
        x={blockX}
        y={top}
        width={BLOCK_W}
        height={BLOCK_H}
        rx={6}
        strokeDasharray="4 3"
        className={cn(
          "fill-none stroke-[1.5]",
          holds ? "stroke-critical-stroke" : "stroke-art-line",
        )}
      />
      <text
        x={blockX + 8}
        y={top + 18}
        className={cn(
          "text-[12px] font-semibold",
          holds ? "fill-critical-label line-through" : "fill-muted-foreground",
        )}
      >
        {fit(what)}
      </text>
      {Array.from({ length: CELLS }, (_, i) => (
        <rect
          key={`cell-${String(i)}`}
          data-part="cell"
          x={blockX + 7 + i * 13}
          y={top + 27}
          width={10}
          height={12}
          rx={2}
          strokeDasharray="3 2"
          className="fill-transparent stroke-art-line stroke-1"
          // The cell's place in the emptying reaches the stylesheet through the CSSOM (UI-1).
          style={{ "--i": i } as React.CSSProperties}
        />
      ))}
    </svg>
  );
}

/** One disk the confirmation names. */
interface ErasedDisk {
  /** Stable for the disk: its device name. */
  id: string;
  kind: ErasePictureKind;
  /** As `ErasePicture`: what is on it, or the words that say it holds nothing. */
  what: string;
  holds: boolean;
  /** The disk named exactly: "sdd, an 8.0 GiB hard disk". */
  title: React.ReactNode;
  /** Its model and serial number, or an array's disks. */
  detail: React.ReactNode;
}

interface ErasedDisksProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  /** The disks to be erased, in the order the person chose them. */
  disks: readonly ErasedDisk[];
  /** Names the list when there are several: "The disks that are erased". */
  listLabel: string;
}

/**
 * The body of an erase confirmation (redesign-add-storage 1.5), for `TypeToConfirmDialog`'s
 * children: one disk drawn large with what is lost, then its name, kind, size, model and serial
 * number; several disks as rows, each drawn small. The dialog's own words say what is lost and ask
 * for every device name to be typed.
 */
function ErasedDisks({
  disks,
  listLabel,
  className,
  ...props
}: ErasedDisksProps) {
  const [only] = disks;
  if (disks.length === 1 && only) {
    return (
      <div
        data-slot="erased-disks"
        className={cn("flex min-w-0 flex-col gap-0.5", className)}
        {...props}
      >
        <ErasePicture
          kind={only.kind}
          what={only.what}
          holds={only.holds}
          className="mb-2.5"
        />
        <p className="font-semibold [overflow-wrap:anywhere] text-foreground">
          {only.title}
        </p>
        <p className="text-sm [overflow-wrap:anywhere] text-muted-foreground">
          {only.detail}
        </p>
      </div>
    );
  }
  return (
    <div
      data-slot="erased-disks"
      className={cn("min-w-0", className)}
      {...props}
    >
      <ul
        aria-label={listLabel}
        className="m-0 flex list-none flex-col border-y border-border p-0"
      >
        {disks.map((disk) => (
          <li
            key={disk.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border py-2.5 first:border-t-0"
          >
            <ErasePicture
              kind={disk.kind}
              what={disk.what}
              holds={disk.holds}
              size="small"
            />
            <span className="flex min-w-0 flex-[1_1_10rem] flex-col gap-0.5">
              <span className="font-semibold [overflow-wrap:anywhere] text-foreground">
                {disk.title}
              </span>
              <span className="text-sm [overflow-wrap:anywhere] text-muted-foreground">
                {disk.detail}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { ErasedDisks, ErasePicture };
export type {
  ErasedDisk,
  ErasedDisksProps,
  ErasePictureKind,
  ErasePictureProps,
};
