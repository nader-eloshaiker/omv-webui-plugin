// SPDX-License-Identifier: GPL-3.0-or-later
// Every role and layout of the pool picture, the space bar and the snapshot line side by side
// (docs/design/redesign-zfs.md 1), for the owner to judge the drawings before the pages use them.
// Development only (UI-11).
import { Page, PageHeader, PageSection } from "@atrium-ui/react-ui-components";
import { LayoutGlyph } from "../../components/atoms/LayoutGlyph.tsx";
import {
  type PoolClass,
  type PoolGroup,
  type PoolMember,
  PoolPicture,
} from "../../components/molecules/PoolPicture.tsx";
import { PoolSpaceBar } from "../../components/molecules/PoolSpaceBar.tsx";
import { SnapshotLine } from "../../components/molecules/SnapshotLine.tsx";
import type { LayoutKey } from "../../zfs/zfsModel.ts";
import "../raid/raid.css";
import {
  bytes,
  GiB,
  LAYOUT_WORD,
  POOL_WORDS,
  SNAPSHOT_WORDS,
  SPACE_WORDS,
  SPACE_WORDS_HIGHLIGHT,
  TiB,
} from "./words.tsx";

const m = (
  id: string,
  role: PoolMember["role"],
  shape: PoolMember["shape"] = "hdd",
  extra: Partial<PoolMember> = {},
): PoolMember => ({ id, role, shape, ...extra });

const CASES: {
  title: string;
  groups: PoolGroup[];
  spares?: PoolMember[];
  classes?: PoolClass[];
}[] = [
  {
    title: "A mirror",
    groups: [
      { layout: "mirror", members: [m("sdb", "working"), m("sdc", "working")] },
    ],
  },
  {
    title: "Two mirrors and a spare",
    groups: [
      { layout: "mirror", members: [m("sdb", "working"), m("sdc", "working")] },
      { layout: "mirror", members: [m("sdd", "working"), m("sde", "working")] },
    ],
    spares: [m("sdf", "spare")],
  },
  {
    title: "Parity, a disk missing",
    groups: [
      {
        layout: "raidz1",
        members: [m("sdb", "working"), m("", "missing"), m("sdd", "working")],
      },
    ],
  },
  {
    title: "Rebuilding onto a new disk",
    groups: [
      {
        layout: "raidz1",
        members: [
          m("sdb", "working"),
          m("sdf", "rebuilding", "hdd", { progress: 45, note: "Was sdc" }),
          m("sdd", "working"),
        ],
      },
    ],
  },
  {
    title: "Double parity, one with errors, one offline",
    groups: [
      {
        layout: "raidz2",
        members: [
          m("sdb", "working", "ssd"),
          m("sdc", "workingErrors", "ssd"),
          m("sdd", "offline", "ssd"),
          m("sde", "working", "ssd"),
        ],
      },
    ],
  },
  {
    title: "Failing, removed and a spare standing in",
    groups: [
      {
        layout: "raidz2",
        members: [
          m("sdb", "failing"),
          m("sdc", "working"),
          m("sdd", "removed"),
          m("sdg", "standingIn"),
          m("sde", "working"),
        ],
      },
    ],
  },
  {
    title: "Triple parity",
    groups: [
      {
        layout: "raidz3",
        members: ["sdb", "sdc", "sdd", "sde", "sdf"].map((d) =>
          m(d, "working"),
        ),
      },
    ],
  },
  {
    title: "A stripe on NVMe, with a read cache",
    groups: [
      {
        layout: "stripe",
        members: [
          m("nvme1n1", "working", "nvme"),
          m("nvme2n1", "working", "nvme"),
        ],
      },
    ],
    classes: [{ label: "Read cache", members: [m("sdh", "working", "ssd")] }],
  },
  {
    title: "A single disk, kind unknown",
    groups: [{ layout: "single", members: [m("sdb", "working", "disk")] }],
  },
  {
    title: "Replace preview: the new disk in sdc's place",
    groups: [
      {
        layout: "mirror",
        members: [
          m("sdb", "working"),
          m("sdd", "joining", "hdd", { note: "In place of sdc" }),
        ],
      },
    ],
  },
];

const PARTS = [
  { name: "media", used: 1.9 * TiB },
  { name: "backup", used: 820 * GiB, limit: 1.5 * TiB },
  { name: "documents", used: 64 * GiB },
  { name: "photos", used: 410 * GiB },
  { name: "scratch", used: 12 * GiB },
];

const NOW = new Date(2026, 11, 5, 12, 0, 0).getTime();
const SNAPS = [
  "2026-11-28_02-00-00",
  "2026-11-29_02-00-00",
  "2026-11-30_02-00-00",
  "before-upgrade",
  "2026-12-02_02-00-00",
  "2026-12-03_02-00-00",
  "2026-12-04_02-00-00",
  "2026-12-05_02-00-00",
];

export function ZfsPictures() {
  return (
    <Page>
      <PageHeader title="The ZFS pictures" />
      <PageSection heading="The pool, large, on a pool's page">
        <div className="lr-gallery">
          {CASES.map((c) => (
            <figure key={c.title} className="lr-figure">
              <PoolPicture
                groups={c.groups}
                spares={c.spares ?? []}
                classes={c.classes ?? []}
                words={POOL_WORDS}
              />
              <figcaption>{c.title}</figcaption>
            </figure>
          ))}
          <figure className="lr-figure">
            <PoolPicture
              groups={[
                {
                  layout: "mirror",
                  members: [m("a", "working"), m("b", "working")],
                },
              ]}
              ghost
            />
            <figcaption>No pool yet (ghost)</figcaption>
          </figure>
        </div>
      </PageSection>
      <PageSection heading="Small, in the list">
        <div className="lr-gallery-row">
          {CASES.map((c) => (
            <figure key={c.title} className="lr-figure">
              <PoolPicture
                groups={c.groups}
                spares={c.spares ?? []}
                size="small"
              />
              <figcaption>{c.title}</figcaption>
            </figure>
          ))}
        </div>
      </PageSection>
      <PageSection heading="Layout glyphs, on the choice cards">
        <div className="lr-gallery-row">
          {(
            [
              ["mirror", 2],
              ["raidz1", 3],
              ["raidz2", 4],
              ["raidz3", 5],
              ["stripe", 2],
              ["single", 1],
            ] as [LayoutKey, number][]
          ).map(([layout, disks]) => (
            <figure key={layout} className="lr-figure">
              <LayoutGlyph layout={layout} disks={disks} />
              <figcaption>{LAYOUT_WORD[layout]}</figcaption>
            </figure>
          ))}
        </div>
      </PageSection>
      <PageSection heading="The space bar">
        <div className="lr-gallery">
          <figure className="lr-figure">
            <PoolSpaceBar
              total={7.1 * TiB}
              parts={PARTS}
              ownFolder={40 * GiB}
              format={bytes}
              words={SPACE_WORDS}
            />
            <figcaption>
              A pool's page: five file systems, the smallest two folded
            </figcaption>
          </figure>
          <figure className="lr-figure">
            <PoolSpaceBar
              total={7.1 * TiB}
              parts={PARTS}
              ownFolder={40 * GiB}
              highlight="backup"
              format={bytes}
              words={SPACE_WORDS_HIGHLIGHT}
            />
            <figcaption>
              A file system's page: backup lit, with its limit
            </figcaption>
          </figure>
          <figure className="lr-figure">
            <PoolSpaceBar
              total={3.2 * TiB}
              parts={PARTS.slice(0, 2)}
              ownFolder={0}
              size="cell"
              format={bytes}
              words={SPACE_WORDS}
            />
            <figcaption>In a table cell</figcaption>
          </figure>
        </div>
      </PageSection>
      <PageSection heading="The snapshot line">
        <div className="lr-gallery-row">
          <figure className="lr-figure">
            <SnapshotLine names={SNAPS} now={NOW} words={SNAPSHOT_WORDS} />
            <figcaption>Eight, one named in the classic interface</figcaption>
          </figure>
          <figure className="lr-figure">
            <SnapshotLine
              names={SNAPS}
              now={NOW}
              words={SNAPSHOT_WORDS}
              mode="rollback"
            />
            <figcaption>Roll back: what is lost</figcaption>
          </figure>
          <figure className="lr-figure">
            <SnapshotLine
              names={SNAPS}
              now={NOW}
              words={SNAPSHOT_WORDS}
              mode="delete"
              target="before-upgrade"
            />
            <figcaption>Delete before-upgrade</figcaption>
          </figure>
          <figure className="lr-figure">
            <SnapshotLine names={[]} now={NOW} words={SNAPSHOT_WORDS} />
            <figcaption>No snapshot yet</figcaption>
          </figure>
          <figure className="lr-figure">
            <SnapshotLine
              names={Array.from({ length: 140 }, (_, i) => {
                const d = new Date(NOW - (140 - i) * 3600 * 1000);
                const p = (n: number) => String(n).padStart(2, "0");
                return `${String(d.getFullYear())}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-00-00`;
              })}
              now={NOW}
              words={SNAPSHOT_WORDS}
            />
            <figcaption>Hourly, 140: the newest that fit are drawn</figcaption>
          </figure>
        </div>
      </PageSection>
    </Page>
  );
}
