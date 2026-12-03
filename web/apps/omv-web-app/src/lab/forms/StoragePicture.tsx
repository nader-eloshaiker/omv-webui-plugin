// SPDX-License-Identifier: GPL-3.0-or-later
// The Add storage pictures (docs/design/redesign-add-storage.md 1.4 and 1.5): development only
// (UI-11). The outcome picture draws the chosen disk as its kind, the band that says it is erased and
// formatted, the new storage with its size and the shared folders it is ready for; with several disks
// they stand side by side and join through the way's glyph. The erase picture, for the confirmation,
// draws what is lost: the old file system on the disk, its cells left blank.
//
// Both are aria-hidden: the consequence summary and the dialog's words say the same facts. JSX from
// props, never an SVG string (UI-2); geometry reaches the CSS as custom properties (UI-1).
import { DrivePicture, Icon } from "@omv-webui/react-ui-components";
import type { CSSProperties } from "react";
import { fit, useLight } from "./lineage.ts";
import { Line, Node } from "./LineageStrip.tsx";
import type { Format, StorageDevice, Way } from "./storageModel.ts";
import { formatName, kindWords, size, WAY, wayBlocks } from "./storageModel.ts";

// ─── The way's glyph: disks as columns, blocks of files on them ──────────────────────────────

const COL = 14;
const GAP = 4;
const TALL = 40;

function wayGlyphWidth(disks: number): number {
  return disks * COL + (disks - 1) * GAP;
}

/** The glyph's drawing at (x, y): a column per disk, each block a letter, a copy the same letter. */
function WayBlocks({
  way,
  disks,
  x = 0,
  y = 0,
}: {
  way: Way;
  disks: number;
  x?: number;
  y?: number;
}) {
  const rows = wayBlocks(way, disks);
  return (
    <g transform={`translate(${String(x)} ${String(y)})`} className="lf-way">
      {Array.from({ length: disks }, (_, d) => {
        const left = d * (COL + GAP);
        return (
          <g key={`disk-${String(d)}`}>
            <rect
              className="lf-way-disk"
              x={left + 0.75}
              y={0.75}
              width={COL - 1.5}
              height={TALL - 1.5}
              rx={3}
            />
            {rows.map((row, r) => {
              const letter = row[d];
              return letter ? (
                <g key={`row-${String(r)}`}>
                  <rect
                    className="lf-way-block"
                    x={left + 2.5}
                    y={4 + r * 11.5}
                    width={COL - 5}
                    height={9}
                    rx={1.5}
                  />
                  <text
                    className="lf-way-letter"
                    x={left + COL / 2}
                    y={11 + r * 11.5}
                  >
                    {letter}
                  </text>
                </g>
              ) : null;
            })}
          </g>
        );
      })}
    </g>
  );
}

/** The glyph on its own, for a choice card. Four disks for the mirror and stripe, which needs four. */
export function WayGlyph({ way, disks }: { way: Way; disks: number }) {
  const n = way === "raid10" ? 4 : Math.min(4, Math.max(2, disks));
  const w = wayGlyphWidth(n);
  return (
    <svg
      className="lf-way-glyph"
      width={w}
      height={TALL}
      viewBox={`0 0 ${String(w)} ${String(TALL)}`}
      aria-hidden="true"
    >
      <WayBlocks way={way} disks={n} />
    </svg>
  );
}

/** One disk or several, side by side, for the choice of how many. */
export function CountGlyph({ several }: { several: boolean }) {
  return (
    <span className="lf-count-glyph">
      <DrivePicture kind="hdd" size="tile" />
      {several ? (
        <>
          <DrivePicture kind="hdd" size="tile" />
          <DrivePicture kind="hdd" size="tile" />
        </>
      ) : null}
    </span>
  );
}

// ─── The outcome picture ──────────────────────────────────────────────────────────────────────

/** A disk drawn as its kind at (x, y), scaled; an array as its icon on a plate. */
function DeviceDrawing({
  device,
  x,
  y,
  scale = 1,
}: {
  device: StorageDevice;
  x: number;
  y: number;
  scale?: number;
}) {
  if (device.kind === "raid") {
    return (
      <Node
        x={x + 20 * scale}
        y={y + 28 * scale}
        w={52}
        h={44}
        icon="raid-array"
        state="on"
      />
    );
  }
  return (
    <g
      transform={`translate(${String(x)} ${String(y)}) scale(${String(scale)})`}
    >
      <DrivePicture kind={device.kind} size="tile" />
    </g>
  );
}

function GhostDisk({
  x,
  y,
  w,
  h,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  return (
    <rect className="lf-ghost-disk" x={x} y={y} width={w} height={h} rx={4} />
  );
}

const MID = 60;

export interface StoragePictureProps {
  mode: "one" | "several";
  /** The chosen devices, in the order listed. */
  chosen: readonly StorageDevice[];
  way: Way;
  format: Format;
  /** The new storage's size, or null before enough is chosen. */
  sizeGiB: number | null;
  /** The run succeeded: the light travels once from the disks to the folders. */
  live: boolean;
}

export function StoragePicture({
  mode,
  chosen,
  way,
  format,
  sizeGiB,
  live,
}: StoragePictureProps) {
  const lightRef = useLight(live);
  const several = mode === "several";
  const ready = sizeGiB !== null;
  const first = chosen[0];

  // Several: the disks side by side above the line, dropping into it like a comb.
  const slots = several ? Math.max(2, chosen.length) : 1;
  const sw = 24;
  const sh = 33.6;
  const sgap = 8;
  const span = slots * sw + (slots - 1) * sgap;
  const left = 50 - span / 2;
  const centers = Array.from(
    { length: slots },
    (_, i) => left + i * (sw + sgap) + sw / 2,
  );
  const glyphDisks =
    way === "raid10" ? 4 : Math.min(4, Math.max(2, chosen.length));
  const glyphW = wayGlyphWidth(glyphDisks);
  const band = {
    x: 170,
    from: several ? 170 - glyphW / 2 - 6 : 152,
    to: several ? 170 + glyphW / 2 + 6 : 188,
  };

  return (
    <svg
      viewBox="0 0 400 140"
      className="lf-picture lf-storage-picture"
      aria-hidden="true"
      data-live={live || undefined}
    >
      {/* The disks */}
      {several ? (
        <>
          {centers.map((cx, i) => {
            const device = chosen[i];
            const x = cx - sw / 2;
            return device ? (
              <g key={device.id}>
                <DeviceDrawing device={device} x={x} y={14} scale={0.6} />
                <Line
                  d={`M ${String(cx)} ${String(14 + sh + 2)} V ${String(MID)}`}
                  on
                />
              </g>
            ) : (
              <g key={`ghost-${String(i)}`}>
                <GhostDisk x={x} y={14} w={sw} h={sh} />
                <Line
                  d={`M ${String(cx)} ${String(14 + sh + 2)} V ${String(MID)}`}
                  on={false}
                />
              </g>
            );
          })}
          <Line
            d={`M ${String(centers[0] ?? 0)} ${String(MID)} H ${String(band.from)}`}
            on={chosen.length > 0}
          />
          <text className="lf-pic-label" x={50} y={80}>
            {chosen.length === 0
              ? "Two or more disks"
              : fit(chosen.map((d) => d.id).join(", "), 18)}
          </text>
          <text className="lf-pic-fact" x={50} y={94}>
            {chosen.length === 0
              ? ""
              : `${String(chosen.length)}\u00a0×\u00a0${size(first?.sizeGiB ?? 0)}`}
          </text>
        </>
      ) : (
        <>
          {first ? (
            <DeviceDrawing device={first} x={30} y={MID - 28} />
          ) : (
            <GhostDisk x={30} y={MID - 28} w={40} h={56} />
          )}
          <Line
            d={`M 76 ${String(MID)} H ${String(band.from)}`}
            on={Boolean(first)}
          />
          <text
            className="lf-pic-label lf-pic-name"
            data-new={first ? undefined : true}
            x={50}
            y={MID + 46}
          >
            {first ? first.id : "A disk"}
          </text>
          <text className="lf-pic-fact" x={50} y={MID + 60}>
            {first
              ? fit(`${size(first.sizeGiB)} ${kindWords(first.kind)}`, 20)
              : ""}
          </text>
        </>
      )}

      {/* The band: erased, then formatted; with several, the way's glyph */}
      <text className="lf-pic-fact lf-pic-band" x={band.x} y={18}>
        <tspan className="lf-pic-erased">Erased</tspan>
        {several ? ", then combined" : ", then formatted"}
      </text>
      <text className="lf-pic-fact lf-pic-band" x={band.x} y={31}>
        {several ? WAY[way].as : `as ${formatName(format)}`}
      </text>
      {several ? (
        <g className="lf-band-glyph" data-on={ready || undefined}>
          <WayBlocks
            way={way}
            disks={glyphDisks}
            x={band.x - glyphW / 2}
            y={MID - TALL / 2}
          />
        </g>
      ) : (
        <g className="lf-band-wipe" data-on={first ? true : undefined}>
          <circle cx={band.x} cy={MID} r={17} className="lf-band-plate" />
          <g transform={`translate(${String(band.x - 8)} ${String(MID - 8)})`}>
            <Icon name="wipe" size={16} motion="none" />
          </g>
        </g>
      )}
      <Line d={`M ${String(band.to)} ${String(MID)} H 236`} on={ready} />

      {/* The new storage */}
      <Node
        x={264}
        y={MID}
        w={56}
        h={48}
        icon="file-system"
        state={ready ? "on" : "new"}
      />
      <text
        className="lf-pic-label lf-pic-name"
        data-new={ready ? undefined : true}
        x={264}
        y={MID + 42}
      >
        New storage
      </text>
      <text className="lf-pic-fact" x={264} y={MID + 56}>
        {sizeGiB === null ? "" : `about ${size(sizeGiB)}`}
      </text>

      {/* Ready for shared folders: a ghost folder */}
      <Line d={`M 292 ${String(MID)} H 334`} on={ready} />
      <Node x={358} y={MID} w={44} h={38} icon="shared-folder" state="off" />
      <text className="lf-pic-fact" x={358} y={MID + 36}>
        Ready for
      </text>
      <text className="lf-pic-fact" x={358} y={MID + 49}>
        shared folders
      </text>

      {ready ? (
        <path
          ref={lightRef}
          className="lf-light"
          d={`M ${several ? String(centers[0] ?? 50) : "76"} ${String(MID)} H 336`}
          pathLength={1}
        />
      ) : null}
    </svg>
  );
}

// ─── The erase picture, for the confirmation ─────────────────────────────────────────────────

const CELLS = 10;

/**
 * What erasing loses (1.5, in DeletePicture's language): the disk as its kind and, beside it, what is
 * on it as a block whose cells are left blank. A disk that holds nothing shows its blank block with
 * "Nothing found on it". The cells empty once, in answer to the dialog opening; the drawing at rest
 * is the finished state.
 */
export function ErasePicture({
  device,
  small = false,
}: {
  device: StorageDevice;
  small?: boolean;
}) {
  const w = small ? 40 : 52;
  const h = small ? 56 : 72;
  const holds = device.holds;
  const what = holds
    ? `${holds.name}, ${holds.type}`
    : device.raid
      ? "Nothing found on the array"
      : "Nothing found on it";
  const blockX = w + 16;
  const blockW = CELLS * 13 + 14;
  const top = (h - 48) / 2;
  return (
    <svg
      className="lf-erase-picture"
      width={blockX + blockW + 2}
      height={h}
      viewBox={`0 0 ${String(blockX + blockW + 2)} ${String(h)}`}
      aria-hidden="true"
      data-holds={holds ? true : undefined}
    >
      {device.kind === "raid" ? (
        <g>
          <rect
            className="lf-node-plate"
            x={1}
            y={(h - 44) / 2}
            width={w - 2}
            height={44}
            rx={8}
          />
          <g
            transform={`translate(${String(w / 2 - 10)} ${String(h / 2 - 10)})`}
          >
            <Icon name="raid-array" size={20} motion="none" />
          </g>
        </g>
      ) : (
        <DrivePicture kind={device.kind} size={small ? "tile" : "large"} />
      )}
      <path
        className="lf-erase-link"
        d={`M ${String(w + 3)} ${String(h / 2)} H ${String(blockX - 2)}`}
      />
      <rect
        className="lf-erase-block"
        x={blockX}
        y={top}
        width={blockW}
        height={48}
        rx={6}
      />
      <text className="lf-erase-what" x={blockX + 8} y={top + 18}>
        {fit(what, 22)}
      </text>
      {Array.from({ length: CELLS }, (_, i) => (
        <rect
          key={`cell-${String(i)}`}
          className="lf-erase-cell"
          x={blockX + 7 + i * 13}
          y={top + 27}
          width={10}
          height={12}
          rx={2}
          style={{ "--i": i } as CSSProperties}
        />
      ))}
    </svg>
  );
}
