// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Storage > RAID, redesigned (docs/design/redesign-raid.md 2). Development only (UI-11).
// Its question: is every array safe, and which one needs me. The summary under the title answers
// first, with when it was read and Refresh beside it; one table lists the arrays, problems first, each
// with its level's glyph, its status and why, its disks drawn small with their counts in words, its
// space and what it holds. Under 40rem the table stacks as every table does (style guide 5.2). With no
// array the page draws two disks joining into one bracket. Every button only shows a note; nothing is
// read or written (UI-4). The figures stand for MdMgmt.enumerateDevices (state, level, size, devices),
// MdMgmt.getDetail (each member's role), FileSystemMgmt.getList (the file system and its space) and
// EmailNotification.get (the alerts line).
import {
  Button,
  ExternalLink,
  Icon,
  Page,
  PageHeader,
  PageSection,
  PairStack,
  ProgressBar,
  SegmentBar,
  StatusIcon,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
} from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { LevelGlyph } from "../../components/atoms/LevelBlocks.tsx";
import { ArrayDisksLine } from "../../components/molecules/ArrayDisksLine.tsx";
import { ArrayPicture } from "../../components/molecules/ArrayPicture.tsx";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import type { KnownLevel } from "../../raid/raidModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import "./raid-pages.css";

// ---- Fixtures -----------------------------------------------------------------------------------

type Health = "ok" | "warning" | "critical";

interface ListArray {
  device: string;
  level: KnownLevel;
  /** "Mirror, RAID1": the plain word, then the RAID number. */
  levelWords: string;
  size: string;
  status: Health;
  /** 0.2's reason, without the progress figures (the bar says them). */
  reason?: string;
  /** A resync, rebuild, reshape or check under way. */
  progress?: { percent: number; words: string; what: string };
  members: PictureMember[];
  /** "2 of 2 working, 1 spare", counted from mdadm's report. */
  diskWords: string;
  /** The file system on it, or nothing yet. */
  fs?: { name: string; percent: number; free: string; size: string };
}

const m = (
  id: string,
  role: PictureMember["role"],
  shape: PictureMember["shape"] = "hdd",
  progress?: number,
): PictureMember => ({ id, role, shape, progress });

const MEDIA = { name: "media", percent: 10, free: "7.0 GiB", size: "7.8 GiB" };

const MD0_OK: ListArray = {
  device: "md0",
  level: "raid1",
  levelWords: "Mirror, RAID1",
  size: "8.0 GiB",
  status: "ok",
  members: [m("sdb", "working"), m("sdc", "working"), m("sdd", "spare")],
  diskWords: "2 of 2 working, 1 spare",
  fs: MEDIA,
};

const MD1_OK: ListArray = {
  device: "md1",
  level: "raid5",
  levelWords: "Parity, RAID5",
  size: "16.0 GiB",
  status: "ok",
  members: [
    m("sde", "working", "ssd"),
    m("sdf", "working", "ssd"),
    m("sdg", "working", "ssd"),
  ],
  diskWords: "3 of 3 working",
};

const MD0_FAILED: ListArray = {
  ...MD0_OK,
  status: "critical",
  reason:
    "A disk is missing or has failed. If one more fails, its files are lost. Replace the disk.",
  members: [m("sdb", "failed"), m("sdc", "working")],
  diskWords: "1 of 2 working, 1 failed",
};

const MD1_SYNCING: ListArray = {
  ...MD1_OK,
  status: "warning",
  reason:
    "Synchronising its disks. Its files can be used, but it is not fully protected until this ends.",
  progress: {
    percent: 45,
    words: "45%, about 1 hour left",
    what: "Synchronising md1",
  },
};

const LISTS: Record<string, ListArray[]> = {
  ok: [MD0_OK, MD1_OK],
  problem: [MD0_FAILED, MD1_SYNCING],
  none: [],
};

/** The summary under the title (2): the answer first, a problem in its status's label ink. */
const SUMMARY: Record<
  string,
  { lead: string; problem?: { status: Health; text: string }; rest?: string }
> = {
  ok: { lead: "2 arrays.", rest: "Both are working and protected." },
  problem: {
    lead: "1 of 2 arrays needs you.",
    problem: { status: "critical", text: "md0 has a failed disk." },
    rest: "md1 is synchronising its disks, 45% done.",
  },
};

const WORD: Record<Health, string> = {
  ok: "OK",
  warning: "Warning",
  critical: "Critical",
};

// ---- The page -----------------------------------------------------------------------------------

export function RaidListLab({
  state,
  onNote,
}: {
  state: string;
  onNote: (text: string) => void;
}) {
  const arrays = LISTS[state] ?? [];
  const summary = SUMMARY[state];
  const create = (
    <Button
      variant="primary"
      onClick={() => {
        onNote("Opens Create a RAID array.");
      }}
    >
      <Icon name="raid-array" mark="create" size={16} />
      Create array
    </Button>
  );

  return (
    <Page>
      <PageHeader
        title={
          <div className="lrp-title">
            <span className="lrp-plate" aria-hidden="true">
              <Icon name="raid-array" size={24} />
            </span>
            <h1 className="text-title text-foreground">RAID</h1>
          </div>
        }
      >
        {summary ? (
          <div className="lrp-summary-row">
            <p role="status" className="lrp-summary">
              <span className="lrp-summary-lead">{summary.lead} </span>
              {summary.problem ? (
                <span
                  className="lrp-summary-problem"
                  data-status={summary.problem.status}
                >
                  <StatusIcon
                    status={summary.problem.status}
                    className="size-4 self-center"
                  />
                  <span>{summary.problem.text} </span>
                </span>
              ) : null}
              {summary.rest ? <span>{summary.rest}</span> : null}
            </p>
            <ReadAt onNote={onNote} />
          </div>
        ) : null}
        <p className="lrp-intro">
          RAID keeps the NAS working when a disk fails. It is not a backup.
        </p>
      </PageHeader>

      {arrays.length === 0 ? (
        <NoArray create={create} onNote={onNote} />
      ) : (
        <PageSection>
          <PairStack>
            <TableToolbar aria-label="RAID actions">{create}</TableToolbar>
            <RaidTable arrays={arrays} onNote={onNote} />
          </PairStack>
        </PageSection>
      )}

      <footer className="lrp-footer">
        {state === "none" ? null : (
          <p className="lrp-prose">
            {state === "problem" ? (
              <>
                Email notifications are off, so a failed disk is shown only
                here.{" "}
                <ExternalLink
                  href="/#/system/notification/settings"
                  newTabLabel="(opens in a new tab)"
                >
                  Notification settings in the classic interface
                </ExternalLink>
              </>
            ) : (
              <>
                When a disk in an array fails, the NAS emails you. Which events
                send email is set under Notifications in the classic interface.{" "}
                <ExternalLink
                  href="/#/system/notification/events"
                  newTabLabel="(opens in a new tab)"
                >
                  Notification events in the classic interface
                </ExternalLink>
              </>
            )}
          </p>
        )}
        <div className="lrp-footer-classic">
          <p className="lrp-muted">
            Repairing an array after a check is in the classic interface.
          </p>
          <p>
            <ExternalLink
              href="/#/storage/md"
              newTabLabel="(opens in a new tab)"
            >
              RAID in the classic interface
            </ExternalLink>
          </p>
        </div>
      </footer>
    </Page>
  );
}

function ReadAt({ onNote }: { onNote: (text: string) => void }) {
  return (
    <p className="lrp-read-at">
      <span>Read at 08:57 PM.</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          onNote("Reads the arrays again.");
        }}
      >
        Refresh
      </Button>
    </p>
  );
}

// ---- The table ----------------------------------------------------------------------------------

function RaidTable({
  arrays,
  onNote,
}: {
  arrays: ListArray[];
  onNote: (text: string) => void;
}) {
  return (
    <Table aria-label="RAID arrays" frameLabel="RAID arrays">
      <TableHeader>
        <TableRow>
          <TableHead>Array</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="lrp-stacked-only">Why</TableHead>
          <TableHead>Disks</TableHead>
          <TableHead>Space</TableHead>
          <TableHead>Holds</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {arrays.map((a) => (
          <ArrayRow key={a.device} array={a} onNote={onNote} />
        ))}
      </TableBody>
    </Table>
  );
}

function ArrayRow({
  array: a,
  onNote,
}: {
  array: ListArray;
  onNote: (text: string) => void;
}) {
  const why: ReactNode =
    a.reason === undefined && a.progress === undefined ? null : (
      <span className="lrp-why">
        {a.reason === undefined ? null : <span>{a.reason}</span>}
        {a.progress === undefined ? null : (
          <ProgressBar
            size="compact"
            value={a.progress.percent}
            valueText={a.progress.words}
            aria-label={a.progress.what}
            className="lrp-row-progress"
          />
        )}
      </span>
    );
  return (
    <TableRow className="lrp-row">
      <TableCell narrow="title">
        <span className="lrp-identity">
          <span className="lrp-glyph" aria-hidden="true">
            <LevelGlyph level={a.level} disks={a.level === "raid5" ? 3 : 2} />
          </span>
          <span className="lrp-identity-words">
            <button
              type="button"
              className="lrp-name"
              aria-label={`Open RAID /dev/${a.device}`}
              onClick={() => {
                onNote(`Opens ${a.device}.`);
              }}
            >
              {a.device}
            </button>
            <span className="lrp-level">{a.levelWords}</span>
          </span>
        </span>
      </TableCell>
      <TableCell narrow="aside" className="lrp-status-cell">
        <span className="lrp-status">
          {a.status === "ok" ? (
            <span className="lrp-ok-word">{WORD.ok}</span>
          ) : (
            <StatusLabel status={a.status} className="whitespace-nowrap">
              {WORD[a.status]}
            </StatusLabel>
          )}
          <span className="lrp-wide-only">{why}</span>
        </span>
      </TableCell>
      <TableCell label="Why" className="lrp-stacked-only">
        {why}
      </TableCell>
      <TableCell label="Disks">
        <ArrayDisksLine level={a.level} members={a.members}>
          {a.diskWords}
        </ArrayDisksLine>
      </TableCell>
      <TableCell label="Space" className="lrp-space-cell">
        <span className="lrp-size">{a.size}</span>
        {a.fs === undefined ? null : (
          <SegmentBar
            size="cell"
            aria-label={`${a.fs.name}: space used`}
            value={a.fs.percent}
            valueText={`${String(a.fs.percent)}% used, ${a.fs.free} free of ${a.fs.size}.`}
            figures={`${String(a.fs.percent)}%, ${a.fs.free} free`}
          />
        )}
      </TableCell>
      <TableCell label="Holds">
        {a.fs === undefined ? (
          <span className="lrp-holds-none">
            <span className="lrp-muted">Nothing yet</span>
            <button
              type="button"
              className={routerLinkClass}
              aria-label={`Add storage on ${a.device}`}
              onClick={() => {
                onNote(`Opens Add storage with ${a.device} chosen.`);
              }}
            >
              Add storage on it
            </button>
          </span>
        ) : (
          <span className="lrp-holds">
            <Icon name="file-system" size={16} className="lrp-holds-icon" />
            <button
              type="button"
              className={routerLinkClass}
              aria-label={`Open file system ${a.fs.name}`}
              onClick={() => {
                onNote(`Opens the file system ${a.fs?.name ?? ""}.`);
              }}
            >
              {a.fs.name}
            </button>
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

// ---- No array yet -------------------------------------------------------------------------------

/** Two disks joining into one bracket: the picture with ghost members (2). */
const GHOSTS: PictureMember[] = [
  m("", "working", "disk"),
  m("", "working", "disk"),
];

function NoArray({
  create,
  onNote,
}: {
  create: ReactNode;
  onNote: (text: string) => void;
}) {
  return (
    <PageSection>
      <div className="lrp-empty">
        <div className="lrp-empty-picture" aria-hidden="true">
          <ArrayPicture level="raid1" members={GHOSTS} ghost scale={1.35} />
        </div>
        <div className="lrp-empty-words">
          <p className="lrp-empty-title">There are no RAID arrays yet.</p>
          <p>
            An array combines disks so the NAS keeps working when one fails.
          </p>
          <div className="lrp-empty-action">{create}</div>
          <p className="lrp-muted">
            To combine disks without RAID, use{" "}
            <button
              type="button"
              className={routerLinkClass}
              onClick={() => {
                onNote("Opens Add storage.");
              }}
            >
              Add storage
            </button>
            .
          </p>
        </div>
      </div>
    </PageSection>
  );
}
