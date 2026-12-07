// SPDX-License-Identifier: GPL-3.0-or-later
// The RAID list's table (redesign-raid 2; phase 5 RAID design 1.3, 1.7): is every array safe, and which
// one needs me. One row per array, problems first and then by name; not paged, in its own named frame.
// Each row: the level's glyph and the array's name with its level, the status word with why and any
// work's progress, its disks drawn small with their counts in words (from each array's report; "2
// disks" when the report could not be read, and then no picture), its size with the space used on the
// file system it holds, and what it holds. No row selection and no row action: an array's actions are
// on its page. Narrower than 40rem it stacks (style guide 5.2): the name as the title, the status word
// beside it, why on a line of its own, each other column a labelled line.
import type {
  ConfiguredFilesystem,
  MdArray,
} from "@omv-webui/react-api-omv/generated";
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  EmptyState,
  Icon,
  RowControl,
  RowLink,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { fsAddress, fsUsage } from "../../filesystems/fsModel.ts";
import { handOffDisk } from "../../filesystems/fsSession.ts";
import { useFsWords } from "../../hooks/useFsWords.ts";
import { useRaidWords } from "../../hooks/useRaidWords.tsx";
import { glyphDiskCount } from "../../raid/arrayPicture.ts";
import {
  arrayAddress,
  levelKey,
  type ArrayState,
  type ArrayUsedBy,
  type Report,
} from "../../raid/raidModel.ts";
import {
  isKnownLevel,
  pictureMembers,
  problemsFirst,
  shortDevice,
  type ShapeOf,
} from "../../raid/raidPages.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { LevelGlyph } from "../atoms/LevelBlocks.tsx";
import { ArrayDisksLine } from "../molecules/ArrayDisksLine.tsx";
import { FsUsageView } from "../molecules/FsStatus.tsx";
import { RaidStateView } from "../molecules/RaidStateView.tsx";

/** Array, Status, Why (stacked only), Disks, Space, Holds. */
const COLUMNS = 6;

/** Shown only when the table stacks: wide, the reason sits under the status word. */
const STACKED_ONLY = "@min-[40rem]:hidden";

/** Stacked, the meter's figures go under its bar: beside it they need more than a phone has. */
const SPACE_CELL =
  "[&_[data-slot=segment-bar]]:flex-wrap [&_[data-slot=segment-bar]]:gap-y-1";

export interface RaidRowView {
  row: MdArray;
  state: ArrayState;
  report: Report | null;
  used: ArrayUsedBy;
}

export function RaidTable({
  rows,
  shapeOf,
  error,
  failed,
  refreshing,
  onRetry,
}: {
  /** Undefined until the arrays are read. Never empty: the page draws "no array yet" itself. */
  rows: readonly RaidRowView[] | undefined;
  shapeOf: ShapeOf;
  error: unknown;
  failed: boolean;
  refreshing: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const firstLoad = rows === undefined && !failed;
  let body: ReactNode;
  if (firstLoad) {
    body = <TableSkeletonRows rows={2} columns={COLUMNS} />;
  } else if (rows === undefined) {
    body = (
      <TableStateRow colSpan={COLUMNS}>
        <EmptyState
          variant="error"
          serverMessage={
            isRpcError(error)
              ? { label: t("app.serverMessage"), text: error.message }
              : undefined
          }
          action={
            <Button variant="neutral" loading={refreshing} onClick={onRetry}>
              {t("common.tryAgain")}
            </Button>
          }
        >
          {t("raid.loadFailed")}
        </EmptyState>
      </TableStateRow>
    );
  } else {
    body = problemsFirst(rows).map((view) => (
      <ArrayRow
        key={`${view.row.uuid}:${view.row.devicefile}`}
        view={view}
        shapeOf={shapeOf}
      />
    ));
  }

  return (
    <Table
      aria-label={t("raid.tableLabel")}
      frameLabel={t("raid.tableLabel")}
      busy={firstLoad || (refreshing && rows !== undefined)}
      busyLabel={firstLoad ? t("raid.loading") : undefined}
    >
      <TableHeader>
        <TableRow>
          <TableHead>{t("raid.col.array")}</TableHead>
          <TableHead>{t("raid.col.status")}</TableHead>
          <TableHead className={STACKED_ONLY}>{t("raid.col.why")}</TableHead>
          <TableHead>{t("raid.col.disks")}</TableHead>
          <TableHead>{t("raid.col.space")}</TableHead>
          <TableHead>{t("raid.col.holds")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{body}</TableBody>
    </Table>
  );
}

// ---- One row ------------------------------------------------------------------------------------

function ArrayRow({ view, shapeOf }: { view: RaidRowView; shapeOf: ShapeOf }) {
  const { t } = useTranslation();
  const words = useRaidWords();
  const { row, state, report, used } = view;
  const key = levelKey(row.level);
  const level = isKnownLevel(key) ? key : null;
  const address = arrayAddress(row);
  const members = pictureMembers(report, state, shapeOf);
  const name = shortDevice(row.devicefile);
  const why = <RaidStateView row={row} state={state} />;

  return (
    <TableRow>
      <TableCell narrow="title" className="@min-[40rem]:min-w-40">
        <span className="flex items-center gap-3">
          {level === null ? null : (
            <span
              aria-hidden="true"
              className="flex h-[30px] flex-none items-center [&_svg]:h-[30px] [&_svg]:w-auto"
            >
              <LevelGlyph
                level={level}
                disks={glyphDiskCount(level, row.numdevices)}
              />
            </span>
          )}
          <span className="flex min-w-0 flex-col gap-line">
            {address === null ? (
              <span dir="auto" className="font-medium [overflow-wrap:anywhere]">
                {name}
              </span>
            ) : (
              <RowLink
                render={
                  <Link to="/storage/md/$array" params={{ array: address }} />
                }
                aria-label={t("raid.open", { device: row.devicefile })}
                className="self-start"
              >
                {name}
              </RowLink>
            )}
            <span className="text-sm whitespace-nowrap text-muted-foreground">
              {words.levelLine(row.level)}
            </span>
            {address === null ? (
              <span className="text-sm text-muted-foreground">
                {t("raid.noPage")}
              </span>
            ) : null}
          </span>
        </span>
      </TableCell>
      <TableCell
        narrow="aside"
        className="@min-[40rem]:min-w-52 @min-[40rem]:align-top"
      >
        <span className="flex flex-col items-start gap-line">
          <StatusWord state={state} label={words.statusWord(state)} />
          <span className="@max-[40rem]:hidden">{why}</span>
        </span>
      </TableCell>
      <TableCell label={t("raid.col.why")} className={STACKED_ONLY}>
        {why}
      </TableCell>
      <TableCell label={t("raid.col.disks")} className="@min-[40rem]:align-top">
        {level === null || members === null ? (
          <span className="text-sm">{words.disksText(row, report)}</span>
        ) : (
          <ArrayDisksLine level={level} members={members}>
            {words.disksText(row, report)}
          </ArrayDisksLine>
        )}
      </TableCell>
      <TableCell
        label={t("raid.col.space")}
        className={`${SPACE_CELL} @min-[40rem]:align-top`}
      >
        <span className="block tabular-nums">{words.sizeText(row.size)}</span>
        <SpaceOnIt used={used} />
      </TableCell>
      <TableCell label={t("raid.col.holds")} className="@min-[40rem]:align-top">
        <HoldsCell view={view} />
      </TableCell>
    </TableRow>
  );
}

/**
 * Status first: a problem or work under way is its icon and word in its label ink; OK is the word
 * alone in secondary text, since a healthy row needs no mark (style guide 10, rule 10).
 */
function StatusWord({ state, label }: { state: ArrayState; label: string }) {
  if (state.status === "ok") {
    return <span className="text-sm text-muted-foreground">{label}</span>;
  }
  return (
    <StatusLabel status={state.status} className="whitespace-nowrap">
      {label}
    </StatusLabel>
  );
}

/** The file system's space used, as the file systems list draws it; nothing when none is on it. */
function SpaceOnIt({ used }: { used: ArrayUsedBy }) {
  const words = useFsWords();
  if (used.kind !== "known") {
    return null;
  }
  const fs = used.configured.find(
    (row: ConfiguredFilesystem) => fsUsage(row) !== "none",
  );
  if (fs === undefined) {
    return null;
  }
  return (
    <FsUsageView row={fs} usage={fsUsage(fs)} label={words.nameText(fs)} />
  );
}

/**
 * What it holds: the file system's name, linked; "Other storage"; or "Nothing yet" with "Add storage
 * on it", unless the array is short of a disk or its state is not known (9.3).
 */
function HoldsCell({ view }: { view: RaidRowView }) {
  const { t } = useTranslation();
  const words = useFsWords();
  const { row, state, used } = view;
  if (used.kind === "loading") {
    return null;
  }
  if (used.kind === "unchecked") {
    return (
      <span className="text-muted-foreground">{t("raid.holds.unknown")}</span>
    );
  }
  if (used.configured.length > 0) {
    return (
      <ul className="flex flex-col gap-line">
        {used.configured.map((fs) => {
          const address = fsAddress(fs);
          const name = words.nameText(fs);
          return (
            <li
              key={`${fs.uuid}:${fs.devicefile}`}
              className="flex items-center gap-2"
            >
              <Icon
                name="file-system"
                size={16}
                className="shrink-0 text-muted-foreground"
              />
              {address === null ? (
                <span dir="auto">{name}</span>
              ) : (
                <RowControl
                  render={
                    <Link
                      to="/storage/filesystems/$fs"
                      params={{ fs: address }}
                    />
                  }
                  aria-label={t("filesystems.open", { name })}
                  className={routerLinkClass}
                >
                  <span dir="auto">{name}</span>
                </RowControl>
              )}
            </li>
          );
        })}
      </ul>
    );
  }
  if (used.other || used.creating) {
    return <span>{t("raid.holds.other")}</span>;
  }
  if (used.found.length > 0) {
    return (
      <span className="text-muted-foreground">{t("raid.holds.found")}</span>
    );
  }
  const refused = state.status === "critical" || state.status === "unknown";
  return (
    <span className="flex flex-col items-start gap-line @max-[40rem]:flex-row @max-[40rem]:flex-wrap @max-[40rem]:gap-x-3">
      <span className="whitespace-nowrap text-muted-foreground">
        {t("raid.holds.none")}
      </span>
      {refused || arrayAddress(row) === null ? null : (
        <RowControl
          render={
            <Link
              to="/storage/filesystems/add"
              // Handed over in memory, never in the address (D22).
              onClick={() => handOffDisk(row.devicefile)}
            />
          }
          // The visible words first, then which array (WCAG 2.5.3): every such row has this link.
          aria-label={t("raid.holds.addStorageName", {
            device: shortDevice(row.devicefile),
          })}
          className={`${routerLinkClass} text-start`}
        >
          {t("raid.holds.addStorage")}
        </RowControl>
      )}
    </span>
  );
}
