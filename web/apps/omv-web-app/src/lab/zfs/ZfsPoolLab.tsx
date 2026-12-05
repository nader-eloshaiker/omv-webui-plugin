// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: a pool's page, redesigned (docs/design/redesign-zfs.md 3), composed as RAID's array page:
// the answer in the header with the pool drawn beside it in its basin, jump links to the sections, and
// "What to do now" standing out on its status family's ground when phase-5-zfs 2.4 says so. Then what
// it holds (the space bar split by file system and the file systems), its disks grouped as ZFS groups
// them, the check, the technical details and, after a rule, deleting it. Development only (UI-11).
// Every button only shows a note or opens its confirmation; nothing is read or written (UI-4). The
// figures stand for Zfs.listPools, the pool's report, Zfs.getPoolDevices, DiskMgmt.getList,
// ShareMgmt.getList and Zfs.getAllSnapshots (see pageData.ts).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ConfirmDialog,
  CopyButton,
  DeletePicture,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Icon,
  Identifier,
  Page,
  PageHeader,
  PageSection,
  PairStack,
  panelClass,
  ProgressBar,
  StatusIcon,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TableRow,
  TaskLog,
  TypeToConfirmDialog,
} from "@omv-webui/react-ui-components";
import { Fragment, type ReactNode, useState } from "react";
import { MemberDrive } from "../../components/molecules/ArrayPicture.tsx";
import {
  NowNotice,
  NowStep,
  NowSteps,
} from "../../components/molecules/NowNotice.tsx";
import {
  type PoolGroup,
  type PoolMember,
  PoolPicture,
} from "../../components/molecules/PoolPicture.tsx";
import { PoolSpaceBar } from "../../components/molecules/PoolSpaceBar.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { PICTURE_ROLE } from "../../zfs/poolPicture.ts";
import {
  byId,
  DISKS,
  type FsFixture,
  member,
  poolReport,
  type ReportDisk,
  spaceParts,
  TANK_FS,
  TANK_MISSING,
  TANK_OK,
  TANK_OWN,
  TANK_TOTAL,
} from "./pageData.ts";
import { bytes, POOL_WORDS, SPACE_WORDS } from "./words.tsx";
import "./zfs-pages.css";

type Note = (text: string) => void;
type Health = "ok" | "warning" | "critical";
type Case = "ok" | "missing" | "rebuilding" | "errors" | "delete";

// ---- Fixtures -----------------------------------------------------------------------------------

interface PoolCase {
  groups: PoolGroup[];
  spares: PoolMember[];
  status: Health;
  /** 0.3's reason as the answer's sentence; a rebuild's figures are on the bar under it. */
  answer: string;
  rebuild?: { onto: string; percent: number; words: string };
  fs: FsFixture[];
  /** The report's state line and each group's disks. */
  report: {
    state: string;
    scan: string[];
    status?: string[];
    groups: { name: string; state: string; disks: ReportDisk[] }[];
    spares: ReportDisk[];
  };
}

const ok = (d: string): ReportDisk => ({ path: byId(d), state: "ONLINE" });

const REPORT_OK = {
  state: "ONLINE",
  scan: [
    "scrub repaired 0B in 05:12:44 with 0 errors on Wed Dec  2 07:12:44 2026",
  ],
  groups: [
    { name: "mirror-0", state: "ONLINE", disks: [ok("sdb"), ok("sdc")] },
    { name: "mirror-1", state: "ONLINE", disks: [ok("sdd"), ok("sde")] },
  ],
  spares: [{ path: byId("sdf"), state: "AVAIL" }],
};

const CASES: Record<Case, PoolCase> = {
  ok: {
    ...TANK_OK,
    status: "ok",
    answer:
      "Every disk is working. Each mirror can lose 1 disk and keep every file, and the spare takes over by itself when one fails.",
    fs: TANK_FS,
    report: REPORT_OK,
  },
  missing: {
    ...TANK_MISSING,
    status: "critical",
    answer:
      "A disk is missing. tank still has every file, but if sdb fails too, everything on tank is lost.",
    fs: TANK_FS,
    report: {
      state: "DEGRADED",
      status: [
        "status: One or more devices could not be used because the label is missing or",
        "        invalid.  Sufficient replicas exist for the pool to continue",
        "        functioning in a degraded state.",
      ],
      scan: REPORT_OK.scan,
      groups: [
        {
          name: "mirror-0",
          state: "DEGRADED",
          disks: [
            ok("sdb"),
            {
              path: "1849302275103650218",
              state: "UNAVAIL",
              note: `was /dev/disk/by-id/${byId("sdc")}-part1`,
            },
          ],
        },
        REPORT_OK.groups[1] ?? { name: "", state: "", disks: [] },
      ],
      spares: [],
    },
  },
  rebuilding: {
    groups: [
      {
        layout: "mirror",
        members: [
          member("sdb", "working"),
          member("sdf", "rebuilding", { progress: 45, note: "Was sdc" }),
        ],
      },
      TANK_OK.groups[1] ?? { layout: "mirror", members: [] },
    ],
    spares: [],
    status: "critical",
    answer:
      "A disk was replaced, and ZFS is rebuilding onto sdf. Until this ends, if sdb fails, everything on tank is lost.",
    rebuild: {
      onto: "sdf",
      percent: 45,
      words: "45.0% done, about 2 hours left",
    },
    fs: TANK_FS,
    report: {
      state: "DEGRADED",
      scan: [
        "resilver in progress since Sat Dec  5 18:41:02 2026",
        "1.42T / 3.16T scanned, 1.42T / 3.16T issued at 248M/s",
        "726G resilvered, 45.00% done, 02:01:13 to go",
      ],
      groups: [
        {
          name: "mirror-0",
          state: "DEGRADED",
          disks: [
            ok("sdb"),
            {
              path: "replacing-1",
              state: "DEGRADED",
            },
            {
              path: "  1849302275103650218",
              state: "UNAVAIL",
              note: `was /dev/disk/by-id/${byId("sdc")}-part1`,
            },
            {
              path: `  ${byId("sdf")}`,
              state: "ONLINE",
              note: "(resilvering)",
            },
          ],
        },
        REPORT_OK.groups[1] ?? { name: "", state: "", disks: [] },
      ],
      spares: [],
    },
  },
  errors: {
    groups: [
      TANK_OK.groups[0] ?? { layout: "mirror", members: [] },
      {
        layout: "mirror",
        members: [member("sdd", "workingErrors"), member("sde", "working")],
      },
    ],
    spares: TANK_OK.spares,
    status: "warning",
    answer:
      "A disk has reported errors: sdd. ZFS repaired them from a copy. Check the pool, and replace the disk if the errors come back.",
    fs: TANK_FS,
    report: {
      ...REPORT_OK,
      status: [
        "status: One or more devices has experienced an unrecoverable error.  An",
        "        attempt was made to correct the error.  Applications are unaffected.",
      ],
      groups: [
        REPORT_OK.groups[0] ?? { name: "", state: "", disks: [] },
        {
          name: "mirror-1",
          state: "ONLINE",
          disks: [
            { path: byId("sdd"), state: "ONLINE", read: 3, cksum: 12 },
            ok("sde"),
          ],
        },
      ],
    },
  },
  delete: {
    ...TANK_OK,
    status: "ok",
    answer:
      "Every disk is working. Each mirror can lose 1 disk and keep every file, and the spare takes over by itself when one fails.",
    fs: [],
    report: REPORT_OK,
  },
};

const isCase = (s: string): s is Case => s in CASES;

const WORD: Record<Health, string> = {
  ok: "OK",
  warning: "Warning",
  critical: "Critical",
};

// ---- The page -----------------------------------------------------------------------------------

export function ZfsPoolLab({ state, onNote }: { state: string; onNote: Note }) {
  const which: Case = isCase(state) ? state : "ok";
  const c = CASES[which];
  const [deleting, setDeleting] = useState(which === "delete");
  const [offline, setOffline] = useState<string | null>(null);

  return (
    <Page className="max-w-5xl">
      <PageHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#zfs"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens ZFS.");
              }}
            >
              ZFS
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        title={
          <h1 className="text-title text-foreground" aria-label="ZFS pool tank">
            tank
          </h1>
        }
        subtitle="Mirror, 2 groups of 2 disks, about 6.5 TiB for files"
        aside={
          <div
            className={panelClass({ ground: "plate", className: "lzp-aside" })}
          >
            <PoolPicture
              groups={c.groups}
              spares={c.spares}
              words={POOL_WORDS}
              scale={1.1}
            />
          </div>
        }
      >
        <Answer c={c} />
        <OnThisPage />
      </PageHeader>

      {which === "missing" ? <ReplaceMissing onNote={onNote} /> : null}
      {which === "rebuilding" ? <Rebuilding /> : null}
      {which === "errors" ? <DiskErrors onNote={onNote} /> : null}

      <Holds c={c} onNote={onNote} />
      <Disks
        which={which}
        c={c}
        onNote={onNote}
        onOffline={(device) => {
          setOffline(device);
        }}
      />
      <Check which={which} onNote={onNote} />
      <Details c={c} />
      <Delete
        c={c}
        onNote={onNote}
        onDelete={() => {
          setDeleting(true);
        }}
      />

      <DeletePoolDialog
        c={c}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={() => {
          setDeleting(false);
          onNote("Deletes pool tank.");
        }}
      />
      <OfflineDialog
        c={c}
        device={offline}
        onClose={() => {
          setOffline(null);
        }}
        onConfirm={(device) => {
          setOffline(null);
          onNote(`Takes ${device} offline.`);
        }}
      />
    </Page>
  );
}

// ---- The header (3.1) ---------------------------------------------------------------------------

function Answer({ c }: { c: PoolCase }) {
  return (
    <div role="status" className="lzp-answer-block">
      <p className="lzp-answer">
        <span className="lzp-answer-word" data-status={c.status}>
          <StatusIcon status={c.status} className="size-5" />
          {WORD[c.status]}
        </span>{" "}
        {c.answer}
      </p>
      {c.rebuild ? (
        <ProgressBar
          value={c.rebuild.percent}
          valueText={c.rebuild.words}
          aria-label={`Rebuilding onto ${c.rebuild.onto}`}
          className="lzp-answer-progress"
        />
      ) : null}
      <p className="lzp-read">
        {c.rebuild
          ? "Read at 08:57:39 PM. Updated every 30 seconds while it rebuilds."
          : "Read at 08:57:39 PM."}
      </p>
    </div>
  );
}

function OnThisPage() {
  const items = [
    ["pool-holds", "What it holds"],
    ["pool-disks", "Disks"],
    ["pool-check", "Check"],
    ["pool-details", "Technical details"],
    ["pool-delete", "Delete"],
  ] as const;
  return (
    <nav aria-label="On this page">
      <ul className="lzp-jump">
        {items.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} className={routerLinkClass}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// ---- What to do now (3.2) -----------------------------------------------------------------------

/** A disk named as a person finds it, drawn small beside the words, so the label is what they match. */
function NamedDisk({
  role,
  children,
}: {
  role: PoolMember["role"];
  children: ReactNode;
}) {
  return (
    <div className="lzp-named">
      <span className="lzp-named-drive">
        <MemberDrive
          member={{
            id: "",
            role: role === "joining" ? "joining" : PICTURE_ROLE[role],
            shape: "hdd",
          }}
        />
      </span>
      <div className="lzp-named-words">
        <p>{children}</p>
      </div>
    </div>
  );
}

function ReplaceMissing({ onNote }: { onNote: Note }) {
  return (
    <NowNotice tone="critical" heading="Replace the missing disk">
      <NamedDisk role="missing">
        A disk of this pool cannot be found any more. It was a 3.6 TiB hard
        disk, WDC WD40EFRX, serial number{" "}
        <strong>
          <Identifier>EXAMPLE-SERIAL-0004</Identifier>
        </strong>
        , last seen as <Identifier>sdc</Identifier>. The disk beside it in its
        mirror is <Identifier>sdb</Identifier>, serial number{" "}
        <strong>
          <Identifier>EXAMPLE-SERIAL-0003</Identifier>
        </strong>
        : leave that one in.
      </NamedDisk>
      <NowSteps>
        <NowStep
          number={1}
          action={
            <Button
              variant="neutral"
              onClick={() => {
                onNote("Looks for new disks.");
              }}
            >
              Look for new disks
            </Button>
          }
        >
          Connect a disk at least 3.6 TiB large. If the NAS has no free place
          for it, turn the NAS off first, swap the missing disk for the new one,
          and turn it on again.
        </NowStep>
        <NowStep
          number={2}
          action={
            <Button
              variant="primary"
              onClick={() => {
                onNote("Opens Replace sdc in tank.");
              }}
            >
              Replace the missing disk…
            </Button>
          }
        >
          Put the new disk in the missing one’s place. ZFS then rebuilds onto it
          from <Identifier>sdb</Identifier>.
        </NowStep>
      </NowSteps>
    </NowNotice>
  );
}

function Rebuilding() {
  return (
    <NowNotice tone="neutral" heading="Rebuilding">
      <p className="lzp-prose">
        ZFS is copying everything onto <Identifier>sdf</Identifier>. This takes
        hours on a large disk. Its files can be used meanwhile. You can leave
        this page or sign out; rebuilding goes on on the NAS.
      </p>
    </NowNotice>
  );
}

function DiskErrors({ onNote }: { onNote: Note }) {
  return (
    <NowNotice tone="warning" heading="A disk has reported errors">
      <NamedDisk role="workingErrors">
        ZFS found errors on <Identifier>sdd</Identifier>, a 3.6 TiB hard disk:
        WDC WD40EFRX, serial number{" "}
        <strong>
          <Identifier>EXAMPLE-SERIAL-0005</Identifier>
        </strong>
        , and repaired them from a copy. A loose cable can cause this as well as
        a failing disk.
      </NamedDisk>
      <NowSteps>
        <NowStep
          number={1}
          action={
            <Button
              variant="primary"
              onClick={() => {
                onNote("Opens Check pool tank now?");
              }}
            >
              Check now…
            </Button>
          }
        >
          Check the pool, so ZFS reads every file again and repairs what it
          finds.
        </NowStep>
        <NowStep
          number={2}
          action={
            <Button
              variant="neutral"
              onClick={() => {
                onNote("Opens Clear the error counts of pool tank?");
              }}
            >
              Clear the error counts…
            </Button>
          }
        >
          Once you have fixed the cause, such as a cable, clear the error
          counts, so new errors show.
        </NowStep>
      </NowSteps>
      <p className="lzp-notice-aside">
        If the errors come back, replace <Identifier>sdd</Identifier>. ZFS keeps
        using it while it copies everything onto the new disk.
      </p>
    </NowNotice>
  );
}

// ---- What it holds (3.3, 1) ---------------------------------------------------------------------

function Holds({ c, onNote }: { c: PoolCase; onNote: Note }) {
  const none = c.fs.length === 0;
  const [open, setOpen] = useState(false);
  return (
    <PageSection id="pool-holds" heading="What it holds">
      <div className="lzp-holds-section">
        <div className="lzp-bar-wrap">
          <PoolSpaceBar
            total={TANK_TOTAL}
            parts={spaceParts(c.fs)}
            ownFolder={TANK_OWN}
            format={bytes}
            words={SPACE_WORDS}
          />
        </div>
        {none ? (
          <p>
            Nothing is kept in a file system on this pool yet. Its own folder
            holds {bytes(TANK_OWN)}.
          </p>
        ) : (
          <FsTable fs={c.fs} onNote={onNote} />
        )}
        <div className="lzp-after-table">
          <Button
            variant={none ? "primary" : "neutral"}
            onClick={() => {
              onNote("Opens Add a file system to tank.");
            }}
          >
            <Icon name="file-system" mark="create" size={16} />
            Add a file system
          </Button>
          <Disclosure open={open} onOpenChange={setOpen}>
            <DisclosureTrigger>What is a file system?</DisclosureTrigger>
            <DisclosurePanel>
              <div className="lzp-table-notes">
                <p>
                  A ZFS file system is a folder on a pool that you can share,
                  with its own size limit and snapshots. All file systems on a
                  pool share its free space.
                </p>
                <p>
                  Every pool is also a file system itself, in the folder named
                  after the pool. It is better to keep files in file systems
                  made on the pool.
                </p>
              </div>
            </DisclosurePanel>
          </Disclosure>
        </div>
      </div>
    </PageSection>
  );
}

function FsTable({ fs, onNote }: { fs: FsFixture[]; onNote: Note }) {
  const rows: (FsFixture & { own?: boolean })[] = [
    ...fs,
    {
      name: "tank",
      used: TANK_OWN,
      limit: null,
      snapshots: null,
      shared: [],
      compression: "lz4",
      own: true,
    },
  ];
  return (
    <Table
      aria-label="File systems on pool tank"
      frameLabel="File systems on pool tank"
    >
      <TableHeader>
        <TableRow>
          <TableHead>File system</TableHead>
          <TableHead>State</TableHead>
          <TableHead numeric>Used</TableHead>
          <TableHead numeric>Snapshots</TableHead>
          <TableHead>Shared folders</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((f) => {
          const full = f.own ? "tank" : `tank/${f.name}`;
          return (
            <TableRow key={full}>
              <TableCell narrow="title">
                <span className="lzp-fs-cell">
                  <Icon name="file-system" size={20} className="lzp-icon" />
                  <span className="lzp-disk-stack">
                    <button
                      type="button"
                      className={routerLinkClass}
                      aria-label={`Open file system ${full}`}
                      onClick={() => {
                        onNote(`Opens the file system ${full}.`);
                      }}
                    >
                      <Identifier>{full}</Identifier>
                    </button>
                    {f.own ? (
                      <span className="lzp-path">The pool’s own folder</span>
                    ) : null}
                  </span>
                </span>
              </TableCell>
              <TableCell narrow="aside">
                <span className="lzp-ok-word">OK</span>
              </TableCell>
              <TableCell label="Used" numeric className="lzp-nowrap">
                {bytes(f.used)}
                {f.limit === null ? null : (
                  <span className="lzp-muted">{` of ${bytes(f.limit)}`}</span>
                )}
              </TableCell>
              <TableCell label="Snapshots" numeric>
                {f.snapshots === null ? null : String(f.snapshots)}
              </TableCell>
              <TableCell label="Shared folders">
                {f.shared.length === 0 ? (
                  <span className="lzp-muted">Not shared</span>
                ) : f.shared.length === 1 ? (
                  "1 shared folder"
                ) : (
                  `${String(f.shared.length)} shared folders`
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

// ---- Disks (3.3, 2) -----------------------------------------------------------------------------

const ROLE_STATUS: Partial<Record<PoolMember["role"], Health>> = {
  failing: "critical",
  failed: "critical",
  missing: "critical",
  removed: "critical",
  workingErrors: "warning",
};

function RoleCell({ m }: { m: PoolMember }) {
  const status = ROLE_STATUS[m.role];
  const word = POOL_WORDS.roles[m.role];
  if (m.role === "rebuilding") {
    return (
      <span className="lzp-role">
        <span>Rebuilding</span>
        <ProgressBar
          size="compact"
          value={m.progress ?? 0}
          valueText={`${String(m.progress ?? 0)}% done`}
          aria-label={`Rebuilding onto ${m.id}`}
          className="lzp-role-progress"
        />
      </span>
    );
  }
  if (m.role === "workingErrors") {
    return (
      <span className="lzp-role">
        <StatusLabel status="warning">Working, with errors</StatusLabel>
        <span className="lzp-role-note">
          3 read, 0 write and 12 checksum errors since the counts were last
          cleared.
        </span>
      </span>
    );
  }
  if (m.role === "spare") {
    return (
      <span className="lzp-role">
        <span>Spare</span>
        <span className="lzp-role-note">Waiting</span>
      </span>
    );
  }
  return status ? (
    <StatusLabel status={status}>{word}</StatusLabel>
  ) : (
    <span>{word}</span>
  );
}

interface DiskRow {
  m: PoolMember;
  replace: boolean;
  offline: boolean;
}

function Disks({
  which,
  c,
  onNote,
  onOffline,
}: {
  which: Case;
  c: PoolCase;
  onNote: Note;
  onOffline: (device: string) => void;
}) {
  // 7.1 and 7.7: Replace on any disk of a mirror while nothing rebuilds; Take offline only while the
  // pool is OK or Warning and the disk's group can lose another.
  const groups = c.groups.map((g, gi) => {
    const intact = g.members.every(
      (x) => x.role === "working" || x.role === "workingErrors",
    );
    return {
      key: `mirror-${String(gi)}`,
      heading: `Mirror, ${String(g.members.length)} disks`,
      description: intact
        ? "It can lose 1 disk and keep every file."
        : "It cannot lose another disk.",
      rows: g.members.map((m): DiskRow => ({
        m,
        replace: which !== "rebuilding",
        offline:
          c.status !== "critical" &&
          intact &&
          (m.role === "working" || m.role === "workingErrors"),
      })),
    };
  });
  const spareRows: DiskRow[] = c.spares.map((m) => ({
    m,
    replace: false,
    offline: false,
  }));
  return (
    <PageSection id="pool-disks" heading="Disks">
      <PairStack>
        <Table aria-label="Disks of pool tank" frameLabel="Disks of pool tank">
          <TableHeader>
            <TableRow>
              <TableHead>Disk</TableHead>
              <TableHead>Model</TableHead>
              <TableHead numeric>Size</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Health</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          {groups.map((g) => (
            <TableBody key={g.key}>
              <TableGroupRow
                colSpan={6}
                heading={g.heading}
                description={g.description}
              />
              {g.rows.map((r, i) => (
                <DiskTableRow
                  key={r.m.id || `missing-${String(i)}`}
                  row={r}
                  onNote={onNote}
                  onOffline={onOffline}
                />
              ))}
            </TableBody>
          ))}
          {spareRows.length > 0 ? (
            <TableBody>
              <TableGroupRow
                colSpan={6}
                heading="Spares"
                description="A spare waits, and takes the place of a failed disk by itself."
              />
              {spareRows.map((r) => (
                <DiskTableRow
                  key={r.m.id}
                  row={r}
                  onNote={onNote}
                  onOffline={onOffline}
                />
              ))}
            </TableBody>
          ) : null}
        </Table>
        <div className="lzp-table-notes">
          {which === "rebuilding" ? (
            <p>
              No disk can be replaced or taken offline until rebuilding ends.
            </p>
          ) : null}
          {which === "missing" ? (
            <p>
              No disk can be taken offline while tank is missing one: it would
              take away more protection.
            </p>
          ) : null}
          {c.spares.length > 0 ? (
            <p>
              Spares, read caches, write logs and metadata disks are added and
              removed in the classic interface.
            </p>
          ) : null}
          <p>
            <button
              type="button"
              className={routerLinkClass}
              onClick={() => {
                onNote("Opens the Disks page.");
              }}
            >
              Check disk health on the Disks page
            </button>
          </p>
        </div>
      </PairStack>
    </PageSection>
  );
}

function DiskTableRow({
  row: { m, replace, offline },
  onNote,
  onOffline,
}: {
  row: DiskRow;
  onNote: Note;
  onOffline: (device: string) => void;
}) {
  const disk = DISKS[m.id];
  const missing = m.role === "missing";
  return (
    <TableRow>
      <TableCell narrow="title">
        {missing ? (
          <span className="lzp-disk">
            <span className="lzp-slot" aria-hidden="true" />
            <span className="lzp-disk-stack">
              <span className="lzp-muted">Missing</span>
              <span className="lzp-path">Last seen as sdc</span>
            </span>
          </span>
        ) : (
          <span className="lzp-disk">
            <Icon name="disk-hdd" size={20} className="lzp-icon" />
            <span className="lzp-disk-stack">
              <button
                type="button"
                className={`${routerLinkClass} lzp-mono`}
                aria-label={`Open disk ${m.id}`}
                onClick={() => {
                  onNote(`Opens the disk ${m.id}.`);
                }}
              >
                {m.id}
              </button>
              {m.note ? (
                <span className="lzp-path">
                  Taking the place of {m.note.replace("Was ", "")}
                </span>
              ) : null}
            </span>
          </span>
        )}
      </TableCell>
      <TableCell label="Model">
        {disk ? (
          <span className="lzp-model">
            <span>{disk.model}</span>
            <Identifier className="lzp-serial">{disk.serial}</Identifier>
          </span>
        ) : (
          <span className="lzp-model">
            <span>WDC WD40EFRX</span>
            <Identifier className="lzp-serial">EXAMPLE-SERIAL-0004</Identifier>
          </span>
        )}
      </TableCell>
      <TableCell label="Size" numeric className="lzp-nowrap">
        {disk?.size ?? "3.6 TiB"}
      </TableCell>
      <TableCell narrow="aside">
        <RoleCell m={m} />
      </TableCell>
      <TableCell label="Health" className="lzp-nowrap">
        {missing ? "" : <span className="lzp-muted">Not checked</span>}
      </TableCell>
      <TableCell className="lzp-actions-cell">
        {replace || offline ? (
          <span className="lzp-actions">
            {offline ? (
              <Button
                variant="neutral"
                size="sm"
                aria-label={`Take ${m.id} offline in pool tank`}
                onClick={() => {
                  onOffline(m.id);
                }}
              >
                Take offline…
              </Button>
            ) : null}
            {replace ? (
              <Button
                variant={missing ? "primary" : "neutral"}
                size="sm"
                aria-label={`Replace ${missing ? "the missing disk" : m.id} in pool tank`}
                onClick={() => {
                  onNote(`Opens Replace ${m.id || "sdc"} in tank.`);
                }}
              >
                Replace…
              </Button>
            ) : null}
          </span>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

// ---- Check, details, delete ---------------------------------------------------------------------

/** An action that cannot be taken now: still reachable, with why beside it. */
function Blocked({ button, reason }: { button: string; reason: ReactNode }) {
  return (
    <div className="lzp-blocked">
      <Button variant="neutral" disabled focusableWhenDisabled>
        {button}
      </Button>
      <p className="lzp-muted">{reason}</p>
    </div>
  );
}

function Check({ which, onNote }: { which: Case; onNote: Note }) {
  return (
    <PageSection
      id="pool-check"
      heading="Check this pool"
      lead="A check reads every file on the pool and compares it with its copies. ZFS repairs what it finds from a good copy. It reads every disk for hours, and keeps the disks awake meanwhile. The pool can be used during a check, a little more slowly."
    >
      <div className="lzp-check-last">
        <p>
          <strong>Last checked 3 days ago</strong>, on Wednesday 2 December 2026
          at 7:12 AM. It found nothing to repair.
        </p>
      </div>
      {which === "missing" ? (
        <Blocked
          button="Check now…"
          reason="Replace the missing disk first: a check would add hours of work to the disks that are left."
        />
      ) : which === "rebuilding" ? (
        <Blocked
          button="Check now…"
          reason="A check cannot run while the pool is being rebuilt."
        />
      ) : (
        <div>
          <Button
            variant="neutral"
            onClick={() => {
              onNote("Opens Check pool tank now?");
            }}
          >
            Check now…
          </Button>
        </div>
      )}
      <p className="lzp-small lzp-muted">
        Checks on a schedule are set up in the classic interface.{" "}
        <ExternalLink
          href="/#/storage/zfs/scrubjobs"
          newTabLabel="(opens in a new tab)"
        >
          Check schedules in the classic interface
        </ExternalLink>
      </p>
    </PageSection>
  );
}

function Details({ c }: { c: PoolCase }) {
  const [open, setOpen] = useState(false);
  return (
    <PageSection
      id="pool-details"
      heading="Technical details"
      lead="The pool’s folder and settings, and ZFS’s own report on the pool: how its disks are arranged, their error counts, the last check, and any damaged files."
    >
      <FactList>
        <FactListItem>
          <FactListLabel>Its folder on the NAS</FactListLabel>
          <FactListValue>
            <span className="lzp-copy-row">
              <Identifier>/tank</Identifier>
              <CopyButton
                text="/tank"
                label="Copy the folder"
                copiedLabel="Copied"
                selectedLabel="Selected. Press Ctrl+C to copy."
                size="icon-sm"
              />
            </span>
          </FactListValue>
        </FactListItem>
        <FactListItem>
          <FactListLabel>Compression</FactListLabel>
          <FactListValue>On (LZ4), saves about 18%</FactListValue>
        </FactListItem>
      </FactList>
      <Disclosure open={open} onOpenChange={setOpen}>
        <DisclosureTrigger>
          {open ? "Hide ZFS’s report" : "Show ZFS’s report"}
        </DisclosureTrigger>
        <DisclosurePanel className="lzp-details">
          <TaskLog
            lines={poolReport({ pool: "tank", ...c.report })}
            label="ZFS’s report on pool tank"
            copyLabel="Copy report"
            copiedLabel="Report copied"
            selectedLabel="Report selected. Press Ctrl+C to copy."
            size="page"
            wrap={false}
            follow={false}
          />
        </DisclosurePanel>
      </Disclosure>
    </PageSection>
  );
}

function Delete({
  c,
  onNote,
  onDelete,
}: {
  c: PoolCase;
  onNote: Note;
  onDelete: () => void;
}) {
  return (
    <PageSection
      id="pool-delete"
      heading="Delete this pool"
      className="border-t border-border pt-6"
      lead="Deleting a pool erases everything on it and frees its disks for other use."
    >
      {c.fs.length > 0 ? (
        <div className="lzp-blocked lzp-blocked-stack">
          <Button variant="neutral" disabled focusableWhenDisabled>
            Delete pool…
          </Button>
          <div className="lzp-blocked-why">
            <p>
              It holds the file systems{" "}
              {c.fs.map((f, i) => (
                <Fragment key={f.name}>
                  <Identifier>{`tank/${f.name}`}</Identifier>
                  {i < c.fs.length - 2
                    ? ", "
                    : i === c.fs.length - 2
                      ? " and "
                      : "."}
                </Fragment>
              ))}
            </p>
            <p className="lzp-muted">
              Delete them first, on their pages.{" "}
              {c.fs.map((f, i) => (
                <Fragment key={f.name}>
                  <button
                    type="button"
                    className={routerLinkClass}
                    onClick={() => {
                      onNote(`Opens the file system tank/${f.name}.`);
                    }}
                  >
                    {`Open ${f.name}`}
                  </button>
                  {i < c.fs.length - 1 ? ", " : null}
                </Fragment>
              ))}
            </p>
          </div>
        </div>
      ) : (
        <div>
          <Button variant="neutral" onClick={onDelete}>
            Delete pool…
          </Button>
        </div>
      )}
    </PageSection>
  );
}

// ---- Confirmations (3.4) ------------------------------------------------------------------------

function DeletePoolDialog({
  c,
  open,
  onOpenChange,
  onConfirm,
}: {
  c: PoolCase;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const disks = [...c.groups.flatMap((g) => g.members), ...c.spares].filter(
    (x) => x.id !== "",
  );
  return (
    <TypeToConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      title="Delete pool tank?"
      description={`Everything on this pool is lost: the files in its own folder (${bytes(TANK_OWN)}) and its 3 snapshots. This cannot be undone.`}
      confirmText="tank"
      prompt="Type tank to confirm."
      confirmLabel="Delete pool"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    >
      <div className="lzp-dialog-picture" aria-hidden="true">
        <div className="lzp-dialog-delete">
          <DeletePicture
            item="tank, its own folder"
            dependents={[]}
            caption="tank's own folder and its 3 snapshots are deleted."
          />
          <PoolPicture
            groups={c.groups}
            spares={c.spares}
            words={POOL_WORDS}
            scale={0.8}
          />
        </div>
      </div>
      <div className="lzp-setting">
        <p>
          Its disks are freed. Each is cleared of the pool’s marks and can be
          used again:
        </p>
        <ul className="lzp-dialog-list">
          {disks.map((x) => {
            const d = DISKS[x.id];
            return (
              <li key={x.id} className="lzp-freed">
                <span>
                  <Identifier>{x.id}</Identifier>
                  {d ? `, ${d.size} (4 TB on the label)` : null}
                </span>
                {d ? (
                  <span className="lzp-muted lzp-small">
                    {`${d.model}, serial number `}
                    <Identifier className="lzp-nowrap">{d.serial}</Identifier>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="lzp-dialog-note">
          The files on them are not overwritten, only made unreadable; wipe a
          disk before you give it away.
        </p>
      </div>
    </TypeToConfirmDialog>
  );
}

function OfflineDialog({
  c,
  device,
  onClose,
  onConfirm,
}: {
  c: PoolCase;
  device: string | null;
  onClose: () => void;
  onConfirm: (device: string) => void;
}) {
  const shown = device ?? "";
  const d = DISKS[shown];
  const partner =
    c.groups
      .find((g) => g.members.some((x) => x.id === shown))
      ?.members.find((x) => x.id !== shown)?.id ?? "";
  const groups = c.groups.map((g) => ({
    ...g,
    members: g.members.map((x) =>
      x.id === shown ? { ...x, role: "offline" as const } : x,
    ),
  }));
  return (
    <ConfirmDialog
      open={device !== null}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      variant="destructive"
      className="lzp-dialog"
      title={`Take ${shown} offline?`}
      description={
        <>
          <Identifier>{shown}</Identifier>
          {d ? `, ${d.model}, serial number ${d.serial}. ` : ". "}
          Pool tank keeps working without it, but if{" "}
          <Identifier>{partner}</Identifier> fails too, everything on tank is
          lost. ZFS stops using the disk until you bring it back or replace it.
        </>
      }
      confirmLabel="Take offline"
      cancelLabel="Cancel"
      onConfirm={() => {
        onConfirm(shown);
      }}
    >
      <div className="lzp-dialog-picture" aria-hidden="true">
        <PoolPicture
          groups={groups}
          spares={c.spares}
          words={POOL_WORDS}
          scale={0.9}
        />
      </div>
    </ConfirmDialog>
  );
}
