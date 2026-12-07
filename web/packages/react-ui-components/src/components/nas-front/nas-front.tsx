// SPDX-License-Identifier: GPL-3.0-or-later
// The drawing of the NAS's front (journal 2026-11-27): a chassis with one bay per disk, each disk in
// its caddy drawn as its kind; the NVMe stick in an M.2 slot on the mainboard under them, held by its
// socket and standoff screw as a disk is by its caddy; under the chassis each disk's words and, at the
// large size, a bracket per drive spanning the disks it is made of.
//
// Every drive is drawn as tall as the hard disk and as wide as its own device's proportion
// (`DrivePicture`), the stick upright. The board row keeps the bays' columns (a subgrid), so the M.2
// slot is exactly a bay wide and tall and its words sit in the columns beside it.
//
// The library knows no OMV read: the caller passes the bays, the sticks, the brackets
// (`nasFrontGroups` makes them from the caller's runs) and every word. The look is Tailwind on the
// theme tokens; the first visit's assembly and the wipe of a check's result are css-ui-style's
// `src/nas-front.css`, keyed on `data-slot` and `data-part`. Geometry from data (the column count, a
// part's place in the assembly, a bracket's span) is set through React's `style`, which writes the
// CSSOM and never markup (UI-1).
import { cva } from "class-variance-authority";
import { Power } from "lucide-react";
import type * as React from "react";
import { cn } from "../../utils";
import { DrivePicture } from "../drive-picture/drive-picture";
import type { DrivePictureShape } from "../drive-picture/drive-picture-model";
import { nasFrontColumns, type NasFrontGroup } from "./nas-front-model";

/** A disk in a bay. */
export interface NasFrontBay {
  id: string;
  /** Its kernel name, under its bay: "sda". */
  device: string;
  /** What it is drawn as; `disk` when its kind was not read (never guess). */
  kind: DrivePictureShape;
  /** Large size only: its kind and size, "Hard disk, 3.6 TiB". Left out in compact and narrow. */
  summary?: React.ReactNode;
  /** Large size only: its temperature or why there is none, "36 °C", "Asleep". */
  detail?: React.ReactNode;
  /** Awake: drawn at work (`DrivePicture busy`). Asleep or not read: still. */
  busy?: boolean;
}

/** An NVMe stick on the mainboard, in its M.2 slot. */
export interface NasFrontStick {
  id: string;
  /** Its kernel name beside it: "nvme0n1". */
  device: string;
  /**
   * Large size only, under its name: "On the mainboard, NVMe SSD, 238.5 GiB, System drive". A
   * `<strong>` inside (the storage it holds) is set in the foreground ink.
   */
  detail?: React.ReactNode;
  /** Awake: its chips light as it works. */
  busy?: boolean;
}

type NasFrontSize = "large" | "small";

const PICTURE = { large: "large", small: "tile" } as const;

const rootVariants = cva(
  "group/nasfront m-0 flex min-w-0 flex-col [--nf-caddy-radius:calc(var(--radius-md)_-_4px)]",
  {
    variants: {
      size: {
        // The large drawing is its own container: under 32rem it tightens (the narrow drawing).
        // A bay is narrower than it is tall, as a drive tray is, so the chassis has a NAS's
        // proportions however wide the page.
        large:
          "@container/nasfront max-w-[calc(var(--n)*(var(--nf-bay-w)+0.5rem)+1.5rem)] gap-3 [--nf-bay-w:7.5rem] compact:[--nf-bay-w:6.25rem]",
        small: "w-80 max-w-full gap-1.5",
      },
    },
  },
);

// The chassis reads as a NAS (owner, 2026-12-07: "not just a rectangular box") from its edges only:
// a thick rounded front, a slim strip across its top (the host name, a vent grille, the power light
// and button), a darker bezel along its foot and two feet. The disks are the picture (owner, the same
// day: "the disks need to be the hero"), so the chassis keeps its padding thin and its trays close.
const chassisVariants = cva(
  cn(
    "relative border-2 border-art-line bg-art-chassis-top",
    "before:absolute before:start-[10%] before:top-full before:rounded-b-[0.4rem] before:bg-art-line",
    "after:absolute after:end-[10%] after:top-full after:rounded-b-[0.4rem] after:bg-art-line",
  ),
  {
    variants: {
      size: {
        large:
          "mb-2 rounded-[1.25rem] px-3.5 pt-10 pb-5 shadow-[inset_0_-8px_0_var(--theme-art-chassis-bottom),inset_0_2px_0_var(--theme-art-surface)] before:h-2 before:w-12 after:h-2 after:w-12 @max-[32rem]/nasfront:px-2.5 @max-[32rem]/nasfront:pt-9 @max-[32rem]/nasfront:pb-4",
        small:
          "mb-1 rounded-[0.875rem] px-2 pt-[30px] pb-3 shadow-[inset_0_-5px_0_var(--theme-art-chassis-bottom)] before:h-1 before:w-6 after:h-1 after:w-6",
      },
    },
  },
);

const faceplateVariants = cva(
  "pointer-events-none absolute inset-x-0 top-0 flex items-center",
  {
    variants: {
      size: {
        large:
          "h-10 gap-4 px-4 @max-[32rem]/nasfront:h-9 @max-[32rem]/nasfront:gap-2.5 @max-[32rem]/nasfront:px-3",
        small: "h-[26px] gap-2 px-2.5",
      },
    },
  },
);

const hostVariants = cva(
  "shrink-0 font-mono font-semibold tracking-wide text-muted-foreground",
  {
    variants: {
      size: {
        large: "text-caption",
        small: "text-xs",
      },
    },
  },
);

const ventVariants = cva("block rounded-full bg-art-line opacity-45", {
  variants: {
    size: {
      large: "h-1 w-5 @max-[32rem]/nasfront:w-3",
      small: "h-0.5 w-2.5",
    },
  },
});

const powerVariants = cva(
  "grid shrink-0 place-items-center rounded-full border-art-line bg-art-surface text-art-line",
  {
    variants: {
      size: {
        large: "size-6 border-[1.5px] [&_svg]:size-3",
        small: "size-3.5 border [&_svg]:size-2",
      },
    },
  },
);

/** The bays, the board, the words and the brackets share the chassis's columns. */
const columns = "grid grid-cols-[repeat(var(--n),minmax(0,1fr))]";

const baysVariants = cva(cn("m-0 list-none p-0", columns), {
  variants: {
    size: {
      large: "gap-2 @max-[32rem]/nasfront:gap-1.5",
      small: "gap-1",
    },
  },
});

// A bay is a dark opening in the chassis, a guide rail down each inner side (owner, 2026-12-07: the
// disks "don't look like they are in drive bays"). In it sits the caddy, a sled: its outline round the
// disk (dashed before a health check) and its front plate with the handle across its foot. Large, the bay keeps a tray's proportion and the disk fills the sled, so the disk grows
// with the page; small, it is a fixed height beside an answer.
const slotVariants = cva(
  cn(
    "relative grid w-full overflow-hidden rounded-md bg-art-chassis-bottom shadow-[inset_0_2px_3px_color-mix(in_srgb,var(--theme-art-line)_35%,transparent)]",
    "before:absolute before:inset-y-[12%] before:start-px before:w-0.5 before:rounded-full before:bg-art-faint",
    "after:absolute after:inset-y-[12%] after:end-px after:w-0.5 after:rounded-full after:bg-art-faint",
  ),
  {
    variants: {
      size: {
        large:
          "aspect-[2/3] px-1.5 pt-1.5 @max-[32rem]/nasfront:px-1 @max-[32rem]/nasfront:pt-1",
        small: "aspect-[2/3] px-0.5 pt-0.5",
      },
    },
  },
);

const caddyVariants = cva(
  "relative z-1 flex min-w-0 flex-col items-center justify-between rounded-(--nf-caddy-radius) border-[1.5px]",
  {
    variants: {
      size: {
        large: "pt-1 @max-[32rem]/nasfront:pt-0.5",
        small: "pt-0.5",
      },
      // Whether the disk's health was read: the drawing's own line, or dashed in the Unknown stroke
      // before the check. `landing`: the result arrived on the page. The caddy's own line is already
      // solid, and the dashed one lies over it and wipes away along the line (its motion is in
      // css-ui-style), so once the motion ends nothing is left over the line: an overlay that stayed
      // would sit half a pixel off it where a 1.5px border rounds to whole pixels.
      outline: {
        solid: "border-art-line",
        unknown: "border-dashed border-unknown-stroke",
        landing:
          "border-art-line after:pointer-events-none after:absolute after:-inset-[1.5px] after:rounded-[inherit] after:border-[1.5px] after:border-dashed after:border-unknown-stroke",
      },
    },
  },
);

const bayPictureVariants = cva("my-auto h-auto", {
  variants: {
    size: {
      large: "min-h-0 w-[88%]",
      small: "min-h-0 w-[90%]",
    },
  },
});

// The sled's front plate, across the bay's mouth: the handle and, large, the disk's light.
const frontVariants = cva(
  "relative mt-1 flex w-full flex-none items-center justify-center rounded-b-[inherit] border-t-[1.5px] border-art-line bg-art-surface",
  {
    variants: {
      size: {
        large: "h-[15%] min-h-4 @max-[32rem]/nasfront:mt-0.5",
        small: "mt-0.5 h-[14%] min-h-2.5",
      },
    },
  },
);

const handleVariants = cva(
  "block w-[58%] rounded-full border-[1.5px] border-art-line",
  { variants: { size: { large: "h-1.5", small: "h-1" } } },
);

const boardVariants = cva(
  cn("overflow-hidden border-t border-dashed border-art-faint", columns),
  {
    variants: {
      size: {
        large: "mt-3 gap-2 pt-3 @max-[32rem]/nasfront:gap-1.5",
        small: "mt-2 gap-1 pt-1.5",
      },
    },
  },
);

// The stick's mount, straight on the mainboard (owner, 2026-12-07: not "encompassed by a drive
// bay"): a bay's column wide, the M.2 socket at its foot that takes the stick's contacts and the
// standoff screw at its head holding the notched end.
const m2Variants = cva("grid", {
  variants: { size: { large: "py-1", small: "py-0.5" } },
});

const screwVariants = cva(
  "relative z-1 block flex-none rounded-full border-art-line bg-art-surface after:absolute after:top-1/2 after:-translate-y-1/2 after:bg-art-line",
  {
    variants: {
      size: {
        large:
          "-mb-1.5 size-[11px] border-[1.5px] after:inset-x-[1.5px] after:h-[1.5px]",
        small: "-mb-1 size-[7px] border after:inset-x-px after:h-px",
      },
    },
  },
);

const socketVariants = cva(
  "relative z-1 block flex-none rounded-[2px] border-art-line bg-art-surface",
  {
    variants: {
      size: {
        // As wide as the stick's picture and a little more, so its contacts sit inside it.
        large: "-mt-[5px] h-[9px] w-[calc(88%*20/52_+_8px)] border-[1.5px]",
        small: "-mt-[3px] h-1.5 w-[calc(90%*20/52_+_5px)] border",
      },
    },
  },
);

// The stick is a quarter of a hard disk's width (20 by 72 to 52 by 72), so large it takes that part
// of the tray the disks fill.
const stickPictureVariants = cva("my-auto h-auto", {
  variants: {
    size: {
      large: "w-full",
      small: "w-full",
    },
  },
});

const wordsVariants = cva(cn("m-0 list-none p-0", columns), {
  variants: {
    size: {
      // Inset by the chassis's padding and edge, so each column sits under its bay.
      large:
        "gap-x-2 px-4 @max-[32rem]/nasfront:gap-x-1.5 @max-[32rem]/nasfront:px-3",
      small: "gap-1 px-2.5",
    },
  },
});

const deviceVariants = cva("font-mono text-foreground", {
  variants: {
    size: {
      large: "text-sm font-semibold",
      small: "text-xs font-medium",
    },
  },
});

const VENTS = ["a", "b", "c", "d", "e", "f"] as const;

const factClass = "text-caption leading-[1.3] text-muted-foreground";

function Bay({
  bay,
  index,
  size,
  outline,
}: {
  bay: NasFrontBay;
  index: number;
  size: NasFrontSize;
  outline: "solid" | "unknown" | "landing";
}) {
  return (
    <li
      data-part="bay"
      data-kind={bay.kind}
      className="flex min-w-0 flex-col items-center"
      style={{ "--i": index } as React.CSSProperties}
    >
      <span data-part="slot" className={slotVariants({ size })}>
        <span data-part="caddy" className={caddyVariants({ size, outline })}>
          <DrivePicture
            kind={bay.kind}
            size={PICTURE[size]}
            busy={bay.busy}
            className={bayPictureVariants({ size })}
            style={{ "--drive-i": index } as React.CSSProperties}
          />
          <span data-part="front" className={frontVariants({ size })}>
            <span data-part="handle" className={handleVariants({ size })} />
            {size === "large" ? (
              <span
                data-part="bay-light"
                className="absolute end-1.5 top-1/2 block size-1 -translate-y-1/2 rounded-full bg-art-line"
              />
            ) : null}
          </span>
        </span>
      </span>
    </li>
  );
}

function Stick({ stick, size }: { stick: NasFrontStick; size: NasFrontSize }) {
  return (
    <span
      data-part="stick"
      className="col-span-full grid min-w-0 grid-cols-subgrid items-center"
    >
      <span data-part="m2" aria-hidden="true" className={m2Variants({ size })}>
        <span className="flex min-w-0 flex-col items-center justify-center">
          <span data-part="screw" className={screwVariants({ size })} />
          <span
            data-part="stick-picture"
            className={cn(
              "flex min-h-0 min-w-0 flex-col items-center justify-between",
              size === "large" ? "w-[calc(88%*20/52)]" : "w-[calc(90%*20/52)]",
            )}
          >
            <DrivePicture
              kind="nvme"
              size={PICTURE[size]}
              busy={stick.busy}
              orientation="upright"
              className={stickPictureVariants({ size })}
            />
          </span>
          <span data-part="socket" className={socketVariants({ size })} />
        </span>
      </span>
      {size === "large" ? (
        <span
          data-part="stick-words"
          className="col-[2/-1] flex min-w-0 flex-col gap-0.5"
        >
          <span data-part="device" className={deviceVariants({ size })}>
            {stick.device}
          </span>
          {stick.detail ? (
            <span
              data-part="fact"
              className={cn(
                factClass,
                "[&_strong]:font-semibold [&_strong]:text-foreground",
              )}
            >
              {stick.detail}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

function Group({ group, index }: { group: NasFrontGroup; index: number }) {
  return (
    <li
      data-part="group"
      data-dashed={group.dashed === true || undefined}
      className="flex min-w-0 flex-col items-center gap-0.5 text-center"
      style={
        {
          "--i": index,
          gridColumn: `${String(group.start)} / span ${String(group.span)}`,
        } as React.CSSProperties
      }
    >
      <span
        data-part="bracket"
        aria-hidden="true"
        className={cn(
          "mt-1 mb-1.5 block h-3 w-full origin-top rounded-b-[6px] border-[1.5px] border-t-0 border-art-line",
          group.dashed && "border-dashed",
        )}
      />
      <span
        data-part="group-name"
        className={cn(
          "text-body",
          group.dashed
            ? "font-normal text-muted-foreground"
            : "font-semibold text-foreground",
        )}
      >
        {group.name}
      </span>
      {group.tech ? (
        <span
          data-part="group-tech"
          className="text-caption text-muted-foreground"
        >
          {group.tech}
        </span>
      ) : null}
    </li>
  );
}

interface NasFrontProps extends Omit<
  React.ComponentProps<"figure">,
  "children" | "aria-label" | "role"
> {
  /** The NAS's host name, on the chassis: "nas". Decorative; say it in `label`. */
  host: string;
  /** The disks in the bays, in the order the caller reads them (no bay position is claimed). */
  bays: readonly NasFrontBay[];
  /** The NVMe sticks on the mainboard, each in its M.2 slot under the bays. */
  board?: readonly NasFrontStick[];
  /** Large size only: a bracket per drive under the chassis, from `nasFrontGroups`. */
  groups?: readonly NasFrontGroup[];
  /**
   * `large`: the welcome's drawing, with each disk's words and the brackets. `small`: beside a later
   * answer, the caddies and the device names only, read as one picture.
   */
  size?: NasFrontSize;
  /**
   * The drawing's accessible name. Large: "The disks in nas and the drives they make". Small, where
   * the drawing is one image, it says what the outlines show: "The disks in nas: not checked since
   * you signed in".
   */
  label: string;
  /** Assemble on this render (a first visit, or Show me around): the disks rise into their bays. */
  assemble?: boolean;
  /**
   * Whether the disks' health was read: false draws each caddy dashed in the Unknown stroke, true in
   * the drawing's own line. Left out, no health is drawn (the welcome's large drawing).
   */
  checked?: boolean;
  /** With `checked`: the result arrived while the page was open, so each outline joins up once. */
  landed?: boolean;
}

/**
 * The NAS's front: the chassis with its host name, a bay per disk drawn as its kind, the NVMe sticks
 * in their M.2 slots on the board, the disks' words under their bays and, large, the brackets naming
 * the storage each run of disks makes (dashed for unused). The large drawing is a figure whose words
 * are lists (the pictures are hidden); the small one is a single image named by `label`.
 */
function NasFront({
  host,
  bays,
  board = [],
  groups = [],
  size = "large",
  label,
  assemble = false,
  checked,
  landed = false,
  className,
  style,
  ...props
}: NasFrontProps) {
  const small = size === "small";
  const outline =
    checked === undefined
      ? "solid"
      : !checked
        ? "unknown"
        : landed
          ? "landing"
          : "solid";
  return (
    <figure
      data-slot="nas-front"
      data-size={size}
      data-assemble={assemble ? "full" : undefined}
      data-checked={checked === undefined ? undefined : String(checked)}
      data-landed={outline === "landing" || undefined}
      aria-label={label}
      role={small ? "img" : undefined}
      className={cn(rootVariants({ size }), className)}
      style={
        {
          "--n": nasFrontColumns(bays.length, board.length),
          ...style,
        } as React.CSSProperties
      }
      {...props}
    >
      <div data-part="chassis" className={chassisVariants({ size })}>
        <span
          data-part="faceplate"
          aria-hidden="true"
          className={faceplateVariants({ size })}
        >
          <span data-part="host" className={hostVariants({ size })}>
            {host}
          </span>
          <span
            data-part="vents"
            className="flex min-w-0 flex-1 justify-center gap-1 overflow-hidden"
          >
            {VENTS.map((v) => (
              <span key={v} className={ventVariants({ size })} />
            ))}
          </span>
          <span
            data-part="power-light"
            className={cn(
              "block shrink-0 rounded-full bg-brand",
              small ? "size-1" : "size-1.5",
            )}
          />
          <span data-part="power" className={powerVariants({ size })}>
            <Power strokeWidth={2.5} />
          </span>
        </span>
        <ol
          data-part="bays"
          aria-hidden="true"
          className={baysVariants({ size })}
        >
          {bays.map((bay, i) => (
            <Bay
              key={bay.id}
              bay={bay}
              index={i}
              size={size}
              outline={outline}
            />
          ))}
        </ol>
        {board.length > 0 ? (
          <div
            data-part="board"
            aria-hidden={small || undefined}
            className={boardVariants({ size })}
          >
            {board.map((stick) => (
              <Stick key={stick.id} stick={stick} size={size} />
            ))}
          </div>
        ) : null}
      </div>
      <ol
        data-part="labels"
        aria-hidden={small || undefined}
        className={cn(wordsVariants({ size }), !small && "mt-0.5")}
      >
        {bays.map((bay) => (
          <li
            key={bay.id}
            data-part="label"
            className="flex min-w-0 flex-col items-center gap-0.5 text-center"
          >
            <span data-part="device" className={deviceVariants({ size })}>
              {bay.device}
            </span>
            {small ? null : (
              <>
                {bay.summary ? (
                  <span
                    data-part="fact"
                    data-fact="kind"
                    className={cn(
                      factClass,
                      "compact:hidden @max-[32rem]/nasfront:hidden",
                    )}
                  >
                    {bay.summary}
                  </span>
                ) : null}
                {bay.detail ? (
                  <span data-part="fact" className={factClass}>
                    {bay.detail}
                  </span>
                ) : null}
              </>
            )}
          </li>
        ))}
      </ol>
      {!small && groups.length > 0 ? (
        <ol data-part="groups" className={wordsVariants({ size })}>
          {groups.map((group, i) => (
            <Group
              key={`${group.id}-${String(group.start)}`}
              group={group}
              index={i}
            />
          ))}
        </ol>
      ) : null}
    </figure>
  );
}

export { NasFront };
export type { NasFrontProps, NasFrontSize };
