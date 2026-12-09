// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: an array's page, redesigned (docs/design/redesign-raid.md 3), composed as a disk's page:
// the answer in the header with the array drawn beside it, jump links to the sections, and "What to do
// now" standing out on its status family's ground when phase-5-raid 2.4 says so. Development only
// (UI-11). Every button only shows a note; nothing is read or written (UI-4). The figures stand for
// MdMgmt.enumerateDevices (state, level, size, devices), MdMgmt.getDetail (each member's role, the
// report), DiskMgmt.getList (model and serial number), MdMgmt.getSlaves (each member's size) and
// FileSystemMgmt.getList (what it holds). The disks are the mock's: VMware virtual disks with example
// serial numbers.
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  CopyButton,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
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
  SegmentBar,
  StatusIcon,
  StatusLabel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TaskLog,
} from "@atrium-ui/react-ui-components";
import { useState, type ReactNode } from "react";
import {
  ArrayPicture,
  MemberDrive,
} from "../../components/molecules/ArrayPicture.tsx";
import {
  NowNotice,
  NowStep,
  NowSteps,
} from "../../components/molecules/NowNotice.tsx";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import "./raid-pages.css";
import { ROLE_WORDS } from "./words.ts";

type Note = (text: string) => void;

// ---- Fixtures -----------------------------------------------------------------------------------

interface DiskFacts {
  model: string;
  serial: string;
  size: string;
}

const DISKS: Record<string, DiskFacts> = {
  sdb: {
    model: "VMware Virtual SATA Hard Drive",
    serial: "EXAMPLE-SERIAL-0003",
    size: "8.0 GiB",
  },
  sdc: {
    model: "VMware Virtual SATA Hard Drive",
    serial: "EXAMPLE-SERIAL-0004",
    size: "8.0 GiB",
  },
  sdd: {
    model: "VMware Virtual SATA Hard Drive",
    serial: "EXAMPLE-SERIAL-0005",
    size: "8.0 GiB",
  },
};

type Case = "spare" | "failed" | "rebuilding" | "missing";
type Health = "ok" | "critical";

interface ArrayCase {
  members: PictureMember[];
  status: Health;
  /** 0.2's reason as the answer's sentence; a rebuild's figures are on the bar under it. */
  answer: string;
  rebuild?: { onto: string; percent: number; words: string };
  /** The file system media is on it. */
  holdsMedia: boolean;
  /** mdadm's state line and the member lines of its report. */
  report: { state: string; counts: string; extra?: string; members: string[] };
}

const m = (
  id: string,
  role: PictureMember["role"],
  progress?: number,
): PictureMember => ({ id, role, shape: "hdd", progress });

const CASES: Record<Case, ArrayCase> = {
  spare: {
    members: [m("sdb", "working"), m("sdc", "working"), m("sdd", "spare")],
    status: "ok",
    answer:
      "Every disk is working. It can lose 1 disk and keep every file, and the spare takes over by itself when one fails.",
    holdsMedia: true,
    report: {
      state: "clean",
      counts:
        "    Active Devices : 2\n   Working Devices : 3\n    Failed Devices : 0\n     Spare Devices : 1",
      members: [
        "       0       8       16        0      active sync   /dev/sdb",
        "       1       8       32        1      active sync   /dev/sdc",
        "",
        "       2       8       48        -      spare   /dev/sdd",
      ],
    },
  },
  failed: {
    members: [m("sdb", "failed"), m("sdc", "working")],
    status: "critical",
    answer:
      "A disk failed. The array still has every file, but it cannot lose another disk.",
    holdsMedia: true,
    report: {
      state: "clean, degraded",
      counts:
        "    Active Devices : 1\n   Working Devices : 1\n    Failed Devices : 1\n     Spare Devices : 0",
      members: [
        "       -       0        0        0      removed",
        "       1       8       32        1      active sync   /dev/sdc",
        "",
        "       0       8       16        -      faulty   /dev/sdb",
      ],
    },
  },
  rebuilding: {
    members: [
      m("sdb", "failed"),
      m("sdc", "working"),
      m("sdd", "rebuilding", 45),
    ],
    status: "critical",
    answer:
      "A disk failed, and the NAS is rebuilding the array onto sdd. Until this ends it cannot lose another disk.",
    rebuild: {
      onto: "sdd",
      percent: 45,
      words: "45% done, about 1 minute left",
    },
    holdsMedia: true,
    report: {
      state: "clean, degraded, recovering",
      counts:
        "    Active Devices : 1\n   Working Devices : 2\n    Failed Devices : 1\n     Spare Devices : 1",
      extra: "\n    Rebuild Status : 45% complete\n",
      members: [
        "       2       8       48        0      spare rebuilding   /dev/sdd",
        "       1       8       32        1      active sync   /dev/sdc",
        "",
        "       0       8       16        -      faulty   /dev/sdb",
      ],
    },
  },
  missing: {
    members: [m("", "missing"), m("sdc", "working")],
    status: "critical",
    answer:
      "A disk is missing. The array still has every file, but it cannot lose another disk.",
    holdsMedia: false,
    report: {
      state: "clean, degraded",
      counts:
        "    Active Devices : 1\n   Working Devices : 1\n    Failed Devices : 0\n     Spare Devices : 0",
      members: [
        "       -       0        0        0      removed",
        "       1       8       32        1      active sync   /dev/sdc",
      ],
    },
  },
};

const isCase = (s: string): s is Case => s in CASES;

/** mdadm's report as the page shows it: the NAS's own name left out of the Name line (2.7). */
function reportLines(c: ArrayCase): string[] {
  const text = `           Version : 1.2
     Creation Time : Sat Nov 21 12:00:00 2026
        Raid Level : raid1
        Array Size : 8379392 (7.99 GiB 8.58 GB)
     Used Dev Size : 8379392 (7.99 GiB 8.58 GB)
      Raid Devices : 2
     Total Devices : ${String(c.members.filter((x) => x.id !== "").length)}
       Persistence : Superblock is persistent

       Update Time : Fri Dec  4 20:57:39 2026
             State : ${c.report.state}
${c.report.counts}

Consistency Policy : resync
${c.report.extra ?? ""}
              Name : 0
              UUID : 00000000:00000000:00000000:00000001
            Events : 61

    Number   Major   Minor   RaidDevice State
${c.report.members.join("\n")}`;
  return text.split("\n");
}

// ---- The page -----------------------------------------------------------------------------------

export function RaidArrayLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const which: Case = isCase(state) ? state : "spare";
  const c = CASES[which];
  const degraded = c.status === "critical";

  return (
    <Page className="max-w-4xl">
      <PageHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#raid"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens RAID.");
              }}
            >
              RAID
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        title={
          <h1 className="text-title text-foreground" aria-label="RAID /dev/md0">
            md0
          </h1>
        }
        subtitle="Mirror, RAID1, 8.0 GiB"
        aside={
          <div
            className={panelClass({ ground: "plate", className: "lrp-aside" })}
          >
            <ArrayPicture
              level="raid1"
              members={c.members}
              words={{ level: "Mirror", roles: ROLE_WORDS }}
              scale={1.3}
            />
          </div>
        }
      >
        <Answer c={c} />
        <OnThisPage />
      </PageHeader>

      {which === "failed" ? <ReplaceFailed onNote={onNote} /> : null}
      {which === "missing" ? <ReplaceMissing onNote={onNote} /> : null}
      {which === "rebuilding" ? <Rebuilding /> : null}

      <Holds c={c} onNote={onNote} />
      <Disks which={which} c={c} onNote={onNote} />

      <PageSection
        id="array-add"
        heading="Add a disk"
        lead={
          which === "spare"
            ? "Adding a disk keeps it as a spare: it waits, and the NAS rebuilds onto it by itself when a disk fails. It does not add space."
            : which === "rebuilding"
              ? undefined
              : "Adding a disk replaces the missing one. The NAS then rebuilds onto it."
        }
      >
        {which === "rebuilding" ? (
          <Blocked
            button="Add the new disk…"
            reason="It is rebuilding onto sdd now. Wait until this ends."
          />
        ) : (
          <div>
            <Button
              variant={degraded ? "primary" : "neutral"}
              onClick={() => {
                onNote("Opens Add a disk to md0.");
              }}
            >
              {degraded ? "Add the new disk…" : "Add a spare…"}
            </Button>
          </div>
        )}
      </PageSection>

      <PageSection
        id="array-check"
        heading="Check this array"
        lead="A check reads every disk of the array and compares the copies, to find damage before a disk is needed for a rebuild. It changes nothing. Run it every month or so. It takes about as long as reading one whole disk, often many hours, and the NAS is slower meanwhile. It wakes the disks."
      >
        {degraded ? (
          <Blocked
            button="Check now…"
            reason="A degraded array cannot be checked. Replace its missing disk first."
          />
        ) : (
          <div>
            <Button
              variant="neutral"
              onClick={() => {
                onNote("Opens Check RAID /dev/md0?");
              }}
            >
              Check now…
            </Button>
          </div>
        )}
      </PageSection>

      <Details c={c} />
      <Delete c={c} onNote={onNote} />
    </Page>
  );
}

// ---- The header ---------------------------------------------------------------------------------

const WORD: Record<Health, string> = { ok: "OK", critical: "Critical" };

/** The answer (3.1): the status's icon and word and its reason as one sentence; a rebuild's bar. */
function Answer({ c }: { c: ArrayCase }) {
  return (
    <div role="status" className="lrp-answer-block">
      <p className="lrp-answer">
        <span className="lrp-answer-word" data-status={c.status}>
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
          className="lrp-answer-progress"
        />
      ) : null}
      <p className="lrp-read">
        {c.rebuild
          ? "Read at 08:57:39 PM. Updated every 30 seconds while it rebuilds."
          : "Read at 08:57:39 PM."}
      </p>
    </div>
  );
}

function OnThisPage() {
  const items = [
    ["array-holds", "What it holds"],
    ["array-disks", "Disks"],
    ["array-add", "Add a disk"],
    ["array-check", "Check"],
    ["array-details", "Technical details"],
    ["array-delete", "Delete"],
  ] as const;
  return (
    <nav aria-label="On this page">
      <ul className="lrp-jump">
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
  failed,
  children,
}: {
  failed?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="lrp-named">
      <span className="lrp-named-drive" data-failed={failed ? "" : undefined}>
        <MemberDrive
          member={{
            id: "sdb",
            role: failed ? "failed" : "working",
            shape: "hdd",
          }}
        />
      </span>
      <div className="lrp-named-words">
        <p>{children}</p>
      </div>
    </div>
  );
}

function ReplaceFailed({ onNote }: { onNote: Note }) {
  return (
    <NowNotice tone="critical" heading="Replace the failed disk">
      <NamedDisk failed>
        <Identifier>sdb</Identifier>, an 8.0 GiB hard disk: VMware Virtual SATA
        Hard Drive, serial number{" "}
        <strong>
          <Identifier>EXAMPLE-SERIAL-0003</Identifier>
        </strong>
        , has failed. Replace it with a disk at least 8.0 GiB large.
      </NamedDisk>
      <NowSteps>
        <NowStep
          number={1}
          action={
            <Button
              variant="neutral"
              onClick={() => {
                onNote("Opens Take sdb out of RAID /dev/md0?");
              }}
            >
              Take sdb out…
            </Button>
          }
        >
          Take the failed disk out of the array.
        </NowStep>
        <NowStep number={2}>
          Turn off the NAS, swap the disks, and turn it on again.
        </NowStep>
        <NowStep
          number={3}
          action={
            <Button
              variant="primary"
              onClick={() => {
                onNote("Opens Add a disk to md0.");
              }}
            >
              Add the new disk…
            </Button>
          }
        >
          Add the new disk to the array.
        </NowStep>
      </NowSteps>
      <p className="lrp-notice-aside">
        If the NAS has a free place for a disk, connect the new disk there
        instead of steps 1 and 2, then add it.
      </p>
    </NowNotice>
  );
}

function ReplaceMissing({ onNote }: { onNote: Note }) {
  return (
    <NowNotice tone="critical" heading="Replace the missing disk">
      <NamedDisk>
        A disk of this array is not connected any more, so the NAS cannot show
        which one it was. This disk is still in the array:{" "}
        <Identifier>sdc</Identifier>, VMware Virtual SATA Hard Drive, serial
        number{" "}
        <strong>
          <Identifier>EXAMPLE-SERIAL-0004</Identifier>
        </strong>
        . The disk that is not this one is the one to replace.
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
          Connect a disk at least 8.0 GiB large.
        </NowStep>
        <NowStep
          number={2}
          action={
            <Button
              variant="primary"
              onClick={() => {
                onNote("Opens Add a disk to md0.");
              }}
            >
              Add the new disk…
            </Button>
          }
        >
          Add the new disk to the array.
        </NowStep>
      </NowSteps>
    </NowNotice>
  );
}

function Rebuilding() {
  return (
    <NowNotice tone="neutral" heading="Rebuilding">
      <p className="lrp-prose">
        The NAS is copying everything onto <Identifier>sdd</Identifier>. This
        takes hours on a large disk. Its files can be used meanwhile. You can
        leave this page or sign out; rebuilding goes on on the NAS.
      </p>
    </NowNotice>
  );
}

// ---- What it holds ------------------------------------------------------------------------------

function Holds({ c, onNote }: { c: ArrayCase; onNote: Note }) {
  return (
    <PageSection id="array-holds" heading="What it holds">
      {c.holdsMedia ? (
        <div className="lrp-fs">
          <span className="lrp-fs-name">
            <Icon name="file-system" size={20} className="lrp-holds-icon" />
            <button
              type="button"
              className={routerLinkClass}
              aria-label="Open file system media"
              onClick={() => {
                onNote("Opens the file system media.");
              }}
            >
              media
            </button>
            <span className="lrp-muted">Standard (EXT4)</span>
          </span>
          <SegmentBar
            size="row"
            aria-label="media: space used"
            value={10}
            mark={85}
            valueText="10% used, 7.0 GiB free of 7.8 GiB."
            figures="10% used, 7.0 GiB free of 7.8 GiB"
          />
          <p className="lrp-muted">2 shared folders are on it.</p>
        </div>
      ) : (
        <>
          <p>Nothing is stored on this array yet.</p>
          <Blocked
            button="Add storage on this array"
            reason="Replace its missing disk first."
          />
        </>
      )}
    </PageSection>
  );
}

// ---- Disks (3.3, 2) -----------------------------------------------------------------------------

function RoleCell({ member }: { member: PictureMember }) {
  switch (member.role) {
    case "failed":
      return <StatusLabel status="critical">Failed</StatusLabel>;
    case "missing":
      return <StatusLabel status="critical">Missing</StatusLabel>;
    case "rebuilding":
      return (
        <span className="lrp-role">
          <span>Rebuilding</span>
          <ProgressBar
            size="compact"
            value={member.progress ?? 0}
            valueText={`${String(member.progress ?? 0)}% done`}
            aria-label={`Rebuilding onto ${member.id}`}
            className="lrp-role-progress"
          />
        </span>
      );
    case "spare":
      return <span>Spare</span>;
    default:
      return <span>Working</span>;
  }
}

function Disks({
  which,
  c,
  onNote,
}: {
  which: Case;
  c: ArrayCase;
  onNote: Note;
}) {
  const degraded = c.status === "critical";
  // 5.1: a failed or spare disk at any time; a working one only while the array is OK and idle.
  const canTakeOut = (member: PictureMember) =>
    member.role === "failed" ||
    member.role === "spare" ||
    (member.role === "working" && !degraded);
  return (
    <PageSection id="array-disks" heading="Disks">
      <PairStack>
        <Table
          aria-label="Disks of RAID /dev/md0"
          frameLabel="Disks of RAID /dev/md0"
        >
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
          <TableBody>
            {c.members.map((member, i) => {
              const disk = DISKS[member.id];
              return (
                <TableRow key={member.id || `missing-${String(i)}`}>
                  <TableCell narrow="title">
                    {member.role === "missing" ? (
                      <span className="lrp-disk">
                        <span className="lrp-slot" aria-hidden="true" />
                        <span className="lrp-muted">No disk</span>
                      </span>
                    ) : (
                      <span className="lrp-disk">
                        <Icon
                          name="disk-hdd"
                          size={20}
                          className="lrp-holds-icon"
                        />
                        <button
                          type="button"
                          className={`${routerLinkClass} lrp-mono`}
                          aria-label={`Open disk ${member.id}`}
                          onClick={() => {
                            onNote(`Opens the disk ${member.id}.`);
                          }}
                        >
                          {member.id}
                        </button>
                      </span>
                    )}
                  </TableCell>
                  <TableCell label="Model">
                    {disk ? (
                      <span className="lrp-model">
                        <span>{disk.model}</span>
                        <Identifier className="lrp-serial">
                          {disk.serial}
                        </Identifier>
                      </span>
                    ) : (
                      <span className="lrp-muted">
                        Not connected, or failed and taken out.
                      </span>
                    )}
                  </TableCell>
                  <TableCell label="Size" numeric>
                    {disk?.size ?? ""}
                  </TableCell>
                  <TableCell narrow="aside">
                    <RoleCell member={member} />
                  </TableCell>
                  <TableCell label="Health">
                    {disk ? <span className="lrp-muted">Not checked</span> : ""}
                  </TableCell>
                  <TableCell className="lrp-actions-cell">
                    {canTakeOut(member) ? (
                      <Button
                        variant="neutral"
                        size="sm"
                        aria-label={`Take ${member.id} out of RAID /dev/md0`}
                        onClick={() => {
                          onNote(
                            `Opens Take ${member.id} out of RAID /dev/md0?`,
                          );
                        }}
                      >
                        Take out…
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <div className="lrp-table-notes">
          {which === "spare" ? (
            <p>A spare waits and takes over by itself when a disk fails.</p>
          ) : null}
          {which === "rebuilding" ? (
            <p>
              <Identifier>sdd</Identifier> is being rebuilt now, so it cannot be
              taken out until this ends.
            </p>
          ) : null}
          {degraded ? (
            <p>
              <Identifier>sdc</Identifier> cannot be taken out: the array is
              already missing a disk, and taking out another would destroy it.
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

// ---- Blocked actions, details, delete -----------------------------------------------------------

/** An action that cannot be taken now: still reachable, with why beside it. */
function Blocked({ button, reason }: { button: string; reason: ReactNode }) {
  return (
    <div className="lrp-blocked">
      <Button variant="neutral" disabled focusableWhenDisabled>
        {button}
      </Button>
      <p className="lrp-muted">{reason}</p>
    </div>
  );
}

function Details({ c }: { c: ArrayCase }) {
  const [open, setOpen] = useState(false);
  return (
    <PageSection
      id="array-details"
      heading="Technical details"
      lead="The array's names and mdadm's own report on it: how it was made and what each disk is doing. The NAS's own name is left out."
    >
      <Disclosure open={open} onOpenChange={setOpen}>
        <DisclosureTrigger>
          {open ? "Hide technical details" : "Show technical details"}
        </DisclosureTrigger>
        <DisclosurePanel className="lrp-details">
          <FactList>
            <FactListItem>
              <FactListLabel>Device name</FactListLabel>
              <FactListValue variant="identifier">/dev/md0</FactListValue>
            </FactListItem>
            <FactListItem>
              <FactListLabel>RAID UUID</FactListLabel>
              <FactListValue>
                <span className="lrp-uuid">
                  <Identifier>00000000:00000000:00000000:00000001</Identifier>
                  <CopyButton
                    text="00000000:00000000:00000000:00000001"
                    label="Copy RAID UUID"
                    copiedLabel="Copied"
                    selectedLabel="Selected. Press Ctrl+C to copy."
                    size="icon-sm"
                  />
                </span>
              </FactListValue>
            </FactListItem>
          </FactList>
          <TaskLog
            lines={reportLines(c)}
            label="Technical details of RAID /dev/md0"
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

function Delete({ c, onNote }: { c: ArrayCase; onNote: Note }) {
  return (
    <PageSection
      id="array-delete"
      heading="Delete this array"
      // After a rule: the destructive act sits apart (style guide 5.2).
      className="border-t border-border pt-6"
      lead="Deleting breaks up the array. Its disks are freed for other use, and everything stored on the array is lost."
    >
      {c.holdsMedia ? (
        <div className="lrp-blocked lrp-blocked-stack">
          <Button variant="neutral" disabled focusableWhenDisabled>
            Delete array…
          </Button>
          <div className="lrp-blocked-why">
            <p>It holds the file system media, which is set up on this NAS.</p>
            <p className="lrp-muted">
              Unmount it, or remove it from the NAS, on its page first.{" "}
              <button
                type="button"
                className={routerLinkClass}
                onClick={() => {
                  onNote("Opens the file system media.");
                }}
              >
                Open file system media
              </button>
            </p>
          </div>
        </div>
      ) : (
        <div>
          <Button
            variant="neutral"
            onClick={() => {
              onNote("Opens Delete RAID /dev/md0?");
            }}
          >
            Delete array…
          </Button>
        </div>
      )}
    </PageSection>
  );
}
