// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage's outcome picture (docs/design/redesign-add-storage.md 1.4): the chosen disk drawn as
// its kind, the band that says it is erased and then formatted, the new storage with its size, and the
// shared folders it is ready for. With several disks they stand side by side and join the new storage
// through the way's glyph. Before a disk is chosen it is a dashed ghost. When the storage is ready a
// light runs once from the disks to the folders.
//
// Create a RAID array (docs/design/redesign-raid.md 4.1) draws the same outcome with its level's
// blocks in the band instead of a BTRFS way's (`blocks`), and, for an array left empty, ends at the
// array itself with no folders after it (`end="array"`).
//
// Create a ZFS pool (docs/design/redesign-zfs.md 4.1) draws the pool as its storage node and ends at
// the file system it makes (`nodes`), drawn solid once enough is chosen, where Add storage ends at the
// shared folders it only leads to.
//
// aria-hidden: the summary beside it says the same in words. JSX from props, never an SVG string
// (UI-2); the words are given translated, and a device's name is drawn as text.
import {
  DrivePicture,
  Icon,
  type DrivePictureShape,
  type IconName,
} from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";
import type { BtrfsProfile } from "../../filesystems/storageChoices.ts";
import {
  fit,
  glyphDisks,
  WAY_TALL,
  wayWidth,
} from "../../filesystems/storagePicture.ts";
import { useTravellingLight } from "../../hooks/useTravellingLight.ts";
import { PictureLine } from "../atoms/PictureLine.tsx";
import { PictureNode } from "../atoms/PictureNode.tsx";
import { WayBlocks } from "../atoms/WayBlocks.tsx";

/** A chosen device as the picture draws it. */
export interface PictureDevice {
  /** Stable, and drawn: "sdb". */
  id: string;
  /** The disk's kind, `disk` when it is not known, or `raid` for an array. */
  shape: DrivePictureShape | "raid";
}

export interface StoragePictureWords {
  /** Under the disk: its name, or "A disk" / "Two or more disks" before one is chosen. */
  disk: string;
  /** Under the name: "8.0 GiB hard disk", "3 × 8.0 GiB". */
  diskFact: string;
  /** The band's first line, "Erased" set apart: "Erased, then formatted". */
  band: ReactNode;
  /** The band's second line: "as Standard (EXT4)", "as a mirror". */
  bandWay: string;
  /** "New storage". */
  storage: string;
  /** "8.0 GiB" for one disk, "about 8.0 GiB" for several, or empty before enough is chosen. */
  storageFact: string;
  /** "Ready for" and "shared folders", on two lines under the folder. */
  ready: [string, string];
}

const MID = 60;
const SLOT_W = 24;
const SLOT_H = 33.6;
const SLOT_GAP = 8;

function Device({
  device,
  x,
  y,
  scale = 1,
}: {
  device: PictureDevice;
  x: number;
  y: number;
  scale?: number;
}) {
  if (device.shape === "raid") {
    return (
      <PictureNode
        x={x + 20 * scale}
        y={y + 28 * scale}
        w={52 * scale}
        h={44 * scale}
        icon="raid-array"
        state="on"
      />
    );
  }
  return (
    <g
      transform={`translate(${String(x)} ${String(y)}) scale(${String(scale)})`}
    >
      <DrivePicture kind={device.shape} size="tile" orientation="upright" />
    </g>
  );
}

function Ghost({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={4}
      className="fill-none stroke-tertiary-foreground stroke-[1.5] [stroke-dasharray:5_4]"
    />
  );
}

const LABEL = "fill-foreground text-[12px] font-semibold";
const FACT = "fill-muted-foreground text-[11px]";

/**
 * What the band draws for several disks: a BTRFS way's blocks, or blocks the caller draws (an mdadm
 * level's `LevelBlocks`) at the origin, `width` wide and the way glyph's height.
 */
type Band =
  | { way: BtrfsProfile; blocks?: never }
  | { way?: never; blocks: { width: number; node: ReactNode } };

export function StoragePicture({
  several,
  devices,
  way,
  blocks,
  ready,
  live,
  words,
  end = "folders",
  nodes,
}: Band & {
  several: boolean;
  /** The chosen devices, in the order listed. */
  devices: readonly PictureDevice[];
  /** Enough is chosen for the new storage to have a size. */
  ready: boolean;
  /** The run succeeded: the light runs once. */
  live: boolean;
  words: StoragePictureWords;
  /**
   * `folders`: the new storage, then the shared folders it is ready for. `array`: an array left
   * empty, drawn as itself, with nothing after it.
   */
  end?: "folders" | "array";
  /**
   * The nodes' icons when they are not Add storage's or RAID's: the storage node's, and the end
   * node's with whether the form makes it (solid once `ready`) or only leads to it (faint).
   */
  nodes?: { storage: IconName; end: IconName; endMade: boolean };
}) {
  const lightRef = useTravellingLight(live);
  const [first] = devices;
  const slots = several ? Math.max(2, devices.length) : 1;
  const span = slots * SLOT_W + (slots - 1) * SLOT_GAP;
  const left = 50 - span / 2;
  const centres = Array.from(
    { length: slots },
    (_, i) => left + i * (SLOT_W + SLOT_GAP) + SLOT_W / 2,
  );
  const glyphW =
    blocks?.width ?? wayWidth(glyphDisks(way ?? "raid1", devices.length));
  const folders = end === "folders";
  const band = {
    x: 170,
    from: several ? 170 - glyphW / 2 - 6 : 152,
    to: several ? 170 + glyphW / 2 + 6 : 188,
  };
  const newName = first === undefined;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 400 140"
      data-slot="storage-picture"
      data-live={live || undefined}
      className="block h-auto w-full max-w-110 overflow-visible font-sans"
    >
      {several ? (
        <>
          {centres.map((cx, i) => {
            const device = devices[i];
            const x = cx - SLOT_W / 2;
            return (
              <g key={device?.id ?? `ghost-${String(i)}`}>
                {device ? (
                  <Device device={device} x={x} y={14} scale={0.6} />
                ) : (
                  <Ghost x={x} y={14} w={SLOT_W} h={SLOT_H} />
                )}
                <PictureLine
                  d={`M ${String(cx)} ${String(14 + SLOT_H + 2)} V ${String(MID)}`}
                  on={device !== undefined}
                />
              </g>
            );
          })}
          <PictureLine
            d={`M ${String(centres[0] ?? 0)} ${String(MID)} H ${String(band.from)}`}
            on={devices.length > 0}
          />
          <text x={50} y={80} textAnchor="middle" className={LABEL}>
            {fit(words.disk, 18)}
          </text>
          <text x={50} y={94} textAnchor="middle" className={FACT}>
            {words.diskFact}
          </text>
        </>
      ) : (
        <>
          {first ? (
            <Device device={first} x={30} y={MID - 28} />
          ) : (
            <Ghost x={30} y={MID - 28} w={40} h={56} />
          )}
          <PictureLine
            d={`M 76 ${String(MID)} H ${String(band.from)}`}
            on={!newName}
          />
          <text
            x={50}
            y={MID + 46}
            textAnchor="middle"
            className={
              newName
                ? "fill-tertiary-foreground text-[12px] font-medium"
                : LABEL
            }
          >
            {fit(words.disk, 14)}
          </text>
          <text x={50} y={MID + 60} textAnchor="middle" className={FACT}>
            {fit(words.diskFact, 20)}
          </text>
        </>
      )}

      <text x={band.x} y={18} textAnchor="middle" className={FACT}>
        {words.band}
      </text>
      <text x={band.x} y={31} textAnchor="middle" className={FACT}>
        {words.bandWay}
      </text>
      {several ? (
        <g
          className={
            ready
              ? "transition-opacity duration-base ease-standard"
              : "opacity-45 transition-opacity duration-base ease-standard"
          }
        >
          {blocks ? (
            <g
              transform={`translate(${String(band.x - glyphW / 2)} ${String(MID - WAY_TALL / 2)})`}
            >
              {blocks.node}
            </g>
          ) : way ? (
            <WayBlocks
              way={way}
              disks={glyphDisks(way, devices.length)}
              x={band.x - glyphW / 2}
              y={MID - WAY_TALL / 2}
            />
          ) : null}
        </g>
      ) : (
        <g
          className={
            newName
              ? "text-warning-stroke opacity-45 transition-opacity duration-base ease-standard"
              : "text-warning-stroke transition-opacity duration-base ease-standard"
          }
        >
          <circle
            cx={band.x}
            cy={MID}
            r={17}
            className="fill-art-surface stroke-art-line stroke-[1.5]"
          />
          <g transform={`translate(${String(band.x - 8)} ${String(MID - 8)})`}>
            <Icon name="wipe" size={16} motion="none" />
          </g>
        </g>
      )}
      <PictureLine d={`M ${String(band.to)} ${String(MID)} H 236`} on={ready} />

      <PictureNode
        x={264}
        y={MID}
        w={56}
        h={48}
        icon={nodes?.storage ?? (folders ? "file-system" : "raid-array")}
        state={ready ? "on" : "new"}
      />
      <text
        x={264}
        y={MID + 42}
        textAnchor="middle"
        className={
          ready ? LABEL : "fill-tertiary-foreground text-[12px] font-medium"
        }
      >
        {words.storage}
      </text>
      <text x={264} y={MID + 56} textAnchor="middle" className={FACT}>
        {words.storageFact}
      </text>

      {folders ? (
        <>
          <PictureLine d={`M 292 ${String(MID)} H 334`} on={ready} />
          <PictureNode
            x={358}
            y={MID}
            w={44}
            h={38}
            icon={nodes?.end ?? "shared-folder"}
            state={nodes?.endMade ? (ready ? "on" : "new") : "off"}
          />
          <text x={358} y={MID + 36} textAnchor="middle" className={FACT}>
            {words.ready[0]}
          </text>
          <text x={358} y={MID + 49} textAnchor="middle" className={FACT}>
            {words.ready[1]}
          </text>
        </>
      ) : null}

      {ready ? (
        <path
          ref={lightRef}
          d={`M ${several ? String(centres[0] ?? 50) : "76"} ${String(MID)} H ${folders ? "336" : "236"}`}
          pathLength={1}
          strokeLinecap="round"
          className="fill-none stroke-trace stroke-4 opacity-0 [stroke-dasharray:0.14_1] [stroke-dashoffset:0.14]"
        />
      ) : null}
    </svg>
  );
}
