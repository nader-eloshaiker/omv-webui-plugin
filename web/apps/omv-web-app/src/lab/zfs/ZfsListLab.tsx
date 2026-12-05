// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Storage > ZFS, redesigned (docs/design/redesign-zfs.md 2). Development only (UI-11).
// Its question: is every pool safe, which needs me, and is any nearly full. The summary under the
// title answers first, with when it was read and Refresh beside it; one table lists the pools,
// problems first, each with its layout's glyph, its status and why, its disks drawn small in their
// basin with the counts in words, its space split by file system, what it holds and its last check.
// Under 40rem the table stacks as every table does (style guide 5.2). With no pool the page draws two
// ghost disks in a basin. Every button only shows a note; nothing is read or written (UI-4). The
// figures stand for Zfs.listPools, the pools' reports, Zfs.getPoolDevices and EmailNotification.get
// (see pageData.ts).
import {
  Button,
  ExternalLink,
  Icon,
  Page,
  PageHeader,
  PageSection,
  PairStack,
  ProgressBar,
  StatusIcon,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Fragment, type ReactNode } from "react";
import { LayoutGlyph } from "../../components/atoms/LayoutGlyph.tsx";
import {
  type PoolGroup,
  type PoolMember,
  PoolPicture,
} from "../../components/molecules/PoolPicture.tsx";
import { PoolSpaceBar } from "../../components/molecules/PoolSpaceBar.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import type { LayoutKey } from "../../zfs/zfsModel.ts";
import {
  ARCHIVE_GROUPS,
  ARCHIVE_TOTAL,
  type FsFixture,
  member,
  spaceParts,
  TANK_FS,
  TANK_MISSING,
  TANK_OK,
  TANK_OWN,
  TANK_TOTAL,
  usedOf,
} from "./pageData.ts";
import { bytes, SPACE_WORDS, TiB } from "./words.tsx";
import "./zfs-pages.css";

type Note = (text: string) => void;
type Health = "ok" | "warning" | "critical";

// ---- Fixtures -----------------------------------------------------------------------------------

interface ListPool {
  name: string;
  layout: LayoutKey;
  glyphDisks: number;
  /** "Mirror, 2 disks"; "2 groups, 4 disks" (phase-5-zfs 0.2). */
  layoutWords: string;
  status: Health;
  /** 0.3's reason, without the progress figures (the bar says them). */
  reason?: string;
  progress?: { percent: number; words: string; what: string };
  groups: PoolGroup[];
  spares: PoolMember[];
  diskWords: string;
  total: number;
  fs: FsFixture[];
  own: number;
  last: { when: string; date: string; overdue?: boolean };
}

const ARCHIVE_FS = (scale: number): FsFixture[] => [
  {
    name: "old-projects",
    used: 3.9 * TiB * scale,
    limit: null,
    snapshots: null,
    shared: [],
    compression: "lz4",
  },
  {
    name: "camera",
    used: 1.95 * TiB * scale,
    limit: null,
    snapshots: null,
    shared: [],
    compression: "lz4",
  },
];

const TANK: ListPool = {
  name: "tank",
  layout: "mirror",
  glyphDisks: 2,
  layoutWords: "2 groups, 4 disks",
  status: "ok",
  groups: TANK_OK.groups,
  spares: TANK_OK.spares,
  diskWords: "4 of 4 working, 1 spare",
  total: TANK_TOTAL,
  fs: TANK_FS,
  own: TANK_OWN,
  last: { when: "3 days ago", date: "2 Dec 2026" },
};

const ARCHIVE_OK: ListPool = {
  name: "archive",
  layout: "raidz1",
  glyphDisks: 3,
  layoutWords: "Parity (RAID-Z1), 3 disks",
  status: "ok",
  groups: ARCHIVE_GROUPS,
  spares: [],
  diskWords: "3 of 3 working",
  total: ARCHIVE_TOTAL,
  fs: ARCHIVE_FS(0.48),
  own: 0,
  last: { when: "41 days ago", date: "25 Oct 2026", overdue: true },
};

const TANK_PROBLEM: ListPool = {
  ...TANK,
  status: "critical",
  reason:
    "A disk is missing. If sdb fails too, everything on tank is lost. Replace the disk.",
  groups: TANK_MISSING.groups,
  spares: [],
  diskWords: "3 of 4 working, 1 missing",
};

const ARCHIVE_CHECKED: ListPool = {
  ...ARCHIVE_OK,
  reason: "Being checked. This can take hours.",
  progress: {
    percent: 27,
    words: "27%, about 3 hours left",
    what: "Checking archive",
  },
  fs: ARCHIVE_FS(1),
  last: { when: "41 days ago", date: "25 Oct 2026" },
};

const LISTS: Record<string, ListPool[]> = {
  ok: [TANK, ARCHIVE_OK],
  problem: [TANK_PROBLEM, ARCHIVE_CHECKED],
  none: [],
};

/** The summary under the title (2): the answer first, each problem in its status's label ink. */
const SUMMARY: Record<
  string,
  { lead: string; problems?: { status: Health; text: string }[]; rest?: string }
> = {
  ok: { lead: "2 pools.", rest: "Both are working and protected." },
  problem: {
    lead: "1 of 2 pools needs you.",
    problems: [
      { status: "critical", text: "tank is missing a disk." },
      {
        status: "warning",
        text: "archive is 86% full. ZFS slows down above 80%.",
      },
    ],
    rest: "archive is being checked, 27% done.",
  },
};

const WORD: Record<Health, string> = {
  ok: "OK",
  warning: "Warning",
  critical: "Critical",
};

/** How full, by the fixed levels for pools (phase-5-zfs 0.3): Warning at 80%, Critical at 95%. */
const fullness = (percent: number): Health =>
  percent >= 95 ? "critical" : percent >= 80 ? "warning" : "ok";

// ---- The page -----------------------------------------------------------------------------------

export function ZfsListLab({ state, onNote }: { state: string; onNote: Note }) {
  const pools = LISTS[state] ?? [];
  const summary = SUMMARY[state];
  const create = (
    <Button
      variant="primary"
      onClick={() => {
        onNote("Opens Create a ZFS pool.");
      }}
    >
      <Icon name="zfs-pool" mark="create" size={16} />
      Create pool
    </Button>
  );

  return (
    <Page>
      <PageHeader
        title={
          <div className="lzp-title">
            <span className="lzp-plate" aria-hidden="true">
              <Icon name="zfs-pool" size={24} />
            </span>
            <h1 className="text-title text-foreground">ZFS</h1>
          </div>
        }
      >
        {summary ? (
          <div className="lzp-summary-row">
            <p role="status" className="lzp-summary">
              <span className="lzp-summary-lead">{summary.lead} </span>
              {summary.problems?.map((p) => (
                <span
                  key={p.text}
                  className="lzp-summary-problem"
                  data-status={p.status}
                >
                  <StatusIcon status={p.status} className="size-4" />
                  <span>{p.text} </span>
                </span>
              ))}
              {summary.rest ? <span>{summary.rest}</span> : null}
            </p>
            <ReadAt onNote={onNote} />
          </div>
        ) : null}
        <p className="lzp-intro">
          A pool keeps your files on its disks and checks every file it reads.
          It is not a backup, but its snapshots can bring back older files.
        </p>
      </PageHeader>

      {pools.length === 0 ? (
        <NoPool create={create} />
      ) : (
        <PageSection>
          <PairStack>
            <TableToolbar aria-label="ZFS actions">{create}</TableToolbar>
            <PoolTable pools={pools} onNote={onNote} />
            <p className="lzp-small lzp-prose">
              {state === "problem" ? (
                <>
                  Email notifications are off, so a failed disk is shown only
                  here and on the dashboard.{" "}
                  <ExternalLink
                    href="/#/system/notification/settings"
                    newTabLabel="(opens in a new tab)"
                  >
                    Notification settings in the classic interface
                  </ExternalLink>
                </>
              ) : (
                <>
                  When a disk in a pool fails, the NAS emails you, if ZFS alerts
                  are on under Notifications in the classic interface.{" "}
                  <ExternalLink
                    href="/#/system/notification/events"
                    newTabLabel="(opens in a new tab)"
                  >
                    Notification events in the classic interface
                  </ExternalLink>
                </>
              )}
            </p>
          </PairStack>
        </PageSection>
      )}

      <footer className="lzp-footer">
        <div className="lzp-footer-classic">
          <p className="lzp-muted">
            Importing a pool, volumes, and scheduled checks and snapshots are in
            the classic interface.
          </p>
          <p>
            <ExternalLink
              href="/#/storage/zfs/pools"
              newTabLabel="(opens in a new tab)"
            >
              ZFS in the classic interface
            </ExternalLink>
          </p>
        </div>
      </footer>
    </Page>
  );
}

function ReadAt({ onNote }: { onNote: Note }) {
  return (
    <p className="lzp-read-at">
      <span>Read at 08:57 PM.</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          onNote("Reads the pools again.");
        }}
      >
        Refresh
      </Button>
    </p>
  );
}

// ---- The table ----------------------------------------------------------------------------------

function PoolTable({ pools, onNote }: { pools: ListPool[]; onNote: Note }) {
  return (
    <Table aria-label="ZFS pools" frameLabel="ZFS pools">
      <TableHeader>
        <TableRow>
          <TableHead>Pool</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="lzp-stacked-only">Why</TableHead>
          <TableHead>Disks</TableHead>
          <TableHead>Space</TableHead>
          <TableHead>Holds</TableHead>
          <TableHead>Last check</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pools.map((p) => (
          <PoolRow key={p.name} pool={p} onNote={onNote} />
        ))}
      </TableBody>
    </Table>
  );
}

function PoolRow({ pool: p, onNote }: { pool: ListPool; onNote: Note }) {
  const used = usedOf(p.fs, p.own);
  const percent = Math.round((used / p.total) * 100);
  const full = fullness(percent);
  const why: ReactNode =
    p.reason === undefined && p.progress === undefined ? null : (
      <span className="lzp-why">
        {p.reason === undefined ? null : <span>{p.reason}</span>}
        {p.progress === undefined ? null : (
          <ProgressBar
            size="compact"
            value={p.progress.percent}
            valueText={p.progress.words}
            aria-label={p.progress.what}
            className="lzp-row-progress"
          />
        )}
      </span>
    );
  return (
    <TableRow className="lzp-row">
      <TableCell narrow="title">
        <span className="lzp-identity">
          <span className="lzp-glyph" aria-hidden="true">
            <LayoutGlyph layout={p.layout} disks={p.glyphDisks} />
          </span>
          <span className="lzp-identity-words">
            <button
              type="button"
              className="lzp-name"
              aria-label={`Open ZFS pool ${p.name}`}
              onClick={() => {
                onNote(`Opens the pool ${p.name}.`);
              }}
            >
              {p.name}
            </button>
            <span className="lzp-layout">{p.layoutWords}</span>
          </span>
        </span>
      </TableCell>
      <TableCell narrow="aside" className="lzp-status-cell">
        <span className="lzp-status">
          {p.status === "ok" ? (
            <span className="lzp-ok-word">{WORD.ok}</span>
          ) : (
            <StatusLabel status={p.status} className="whitespace-nowrap">
              {WORD[p.status]}
            </StatusLabel>
          )}
          <span className="lzp-wide-only">{why}</span>
        </span>
      </TableCell>
      <TableCell label="Why" className="lzp-stacked-only">
        {why}
      </TableCell>
      <TableCell label="Disks">
        <span className="lzp-disks-line">
          <PoolPicture groups={p.groups} spares={p.spares} size="small" />
          <span>{p.diskWords}</span>
        </span>
      </TableCell>
      <TableCell label="Space">
        <span className="lzp-space">
          <PoolSpaceBar
            total={p.total}
            parts={spaceParts(p.fs)}
            ownFolder={p.own}
            size="cell"
            format={bytes}
            words={SPACE_WORDS}
          />
          <span className="lzp-space-figures">
            <span>
              {`${String(percent)}% full, ${bytes(p.total - used)} free`}
            </span>
            {full === "ok" ? null : (
              <StatusLabel status={full} className="whitespace-nowrap">
                {WORD[full]}
              </StatusLabel>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell label="Holds">
        <Holds pool={p} onNote={onNote} />
      </TableCell>
      <TableCell label="Last check">
        <span className="lzp-check">
          <span>{p.last.when}</span>
          <span className="lzp-muted">{p.last.date}</span>
          {p.last.overdue ? (
            <span className="lzp-muted lzp-check-advice">
              Check it about once a month.
            </span>
          ) : null}
        </span>
      </TableCell>
    </TableRow>
  );
}

/** The file systems by name, up to three, then "and 2 more"; "Nothing yet" with the link to add one. */
function Holds({ pool: p, onNote }: { pool: ListPool; onNote: Note }) {
  if (p.fs.length === 0) {
    return (
      <span className="lzp-holds-none">
        <span className="lzp-muted">Nothing yet</span>
        <button
          type="button"
          className={routerLinkClass}
          aria-label={`Add a file system to ${p.name}`}
          onClick={() => {
            onNote(`Opens Add a file system to ${p.name}.`);
          }}
        >
          Add a file system
        </button>
      </span>
    );
  }
  const shown = p.fs.length > 3 ? p.fs.slice(0, 3) : p.fs;
  const more = p.fs.length - shown.length;
  return (
    <span className="lzp-holds">
      {shown.map((f, i) => (
        <Fragment key={f.name}>
          <button
            type="button"
            className={routerLinkClass}
            aria-label={`Open file system ${p.name}/${f.name}`}
            onClick={() => {
              onNote(`Opens the file system ${p.name}/${f.name}.`);
            }}
          >
            {f.name}
          </button>
          {i < shown.length - 1 ? (
            <>{i === shown.length - 2 && more === 0 ? " and " : ", "}</>
          ) : null}
        </Fragment>
      ))}
      {more > 0 ? (
        <>
          {" "}
          <span className="lzp-nowrap">{`and ${String(more)} more`}</span>
        </>
      ) : null}
    </span>
  );
}

// ---- No pool yet --------------------------------------------------------------------------------

/** Two ghost disks standing in a basin (2). */
const GHOSTS: PoolGroup[] = [
  {
    layout: "mirror",
    members: [member("a", "working"), member("b", "working")],
  },
];

function NoPool({ create }: { create: ReactNode }) {
  return (
    <PageSection>
      <div className="lzp-empty">
        <div className="lzp-empty-picture" aria-hidden="true">
          <PoolPicture groups={GHOSTS} ghost scale={1.4} />
        </div>
        <div className="lzp-empty-words">
          <p className="lzp-empty-title">There are no ZFS pools yet.</p>
          <p>
            A pool joins disks into one store of space, checks every file, and
            can keep snapshots.
          </p>
          <div className="lzp-empty-action">{create}</div>
          <p className="lzp-muted">
            A pool from another NAS is imported in the classic interface.
          </p>
        </div>
      </div>
    </PageSection>
  );
}
