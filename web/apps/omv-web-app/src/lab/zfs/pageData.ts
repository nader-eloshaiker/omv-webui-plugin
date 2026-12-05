// SPDX-License-Identifier: GPL-3.0-or-later
// The example data the ZFS list, a pool's page and a file system's page share (docs/design/redesign-zfs.md
// 2, 3 and 5), so the three prototypes agree with each other. Development only (UI-11). The figures
// stand for Zfs.listPools (each pool and file system: used, available, size limit, capacity, state,
// lastscrub), the pool's report (Zfs.getObjectDetails, type Pool: each disk's state and error counts,
// the scan line), Zfs.getPoolDevices (each disk's path), DiskMgmt.getList (model, serial number, size),
// Zfs.getAllSnapshots (each snapshot's name and used) and ShareMgmt.getList (the shared folders). The
// disks have example serial numbers; nothing here is read from a NAS.
import type {
  PoolGroup,
  PoolMember,
} from "../../components/molecules/PoolPicture.tsx";
import type { SpacePart } from "../../zfs/poolPicture.ts";
import { GiB, TiB } from "./words.tsx";

export const MiB = 1024 ** 2;

// ---- Disks ---------------------------------------------------------------------------------------

export interface DiskFacts {
  model: string;
  serial: string;
  size: string;
  /** "a 3.6 TiB hard disk" */
  kind: string;
}

const wd = (n: number): DiskFacts => ({
  model: "WDC WD40EFRX",
  serial: `EXAMPLE-SERIAL-${String(n).padStart(4, "0")}`,
  size: "3.6 TiB",
  kind: "hard disk",
});
const iw = (n: number): DiskFacts => ({
  model: "ST4000VN008",
  serial: `EXAMPLE-SERIAL-${String(n).padStart(4, "0")}`,
  size: "3.6 TiB",
  kind: "hard disk",
});

export const DISKS: Record<string, DiskFacts> = {
  sdb: wd(3),
  sdc: wd(4),
  sdd: wd(5),
  sde: wd(6),
  sdf: wd(7),
  sdg: iw(8),
  sdh: iw(9),
  sdi: iw(10),
};

/** The path ZFS names a disk by, as the report prints it. */
export const byId = (device: string): string => {
  const d = DISKS[device];
  return d ? `ata-${d.model.replace(/ /g, "_")}_${d.serial}` : device;
};

export const member = (
  id: string,
  role: PoolMember["role"],
  extra: Partial<PoolMember> = {},
): PoolMember => ({ id, role, shape: "hdd", ...extra });

// ---- tank's file systems -------------------------------------------------------------------------

export interface SharedFolderRef {
  name: string;
  /** How it is shared, in words. */
  via: string;
}

export interface FsFixture {
  /** The name after the pool's: "media". */
  name: string;
  used: number;
  limit: number | null;
  /** The snapshots' count once read this session; null when not read yet. */
  snapshots: number | null;
  shared: SharedFolderRef[];
  compression: "lz4" | "off" | "zstd";
}

export const TANK_FS: FsFixture[] = [
  {
    name: "media",
    used: 1.9 * TiB,
    limit: null,
    snapshots: 6,
    shared: [
      { name: "Films", via: "Shared with Windows and Mac (SMB)" },
      { name: "Music", via: "Shared with Windows and Mac (SMB)" },
    ],
    compression: "lz4",
  },
  {
    name: "backup",
    used: 820 * GiB,
    limit: 1.5 * TiB,
    snapshots: 3,
    shared: [{ name: "Backups", via: "Shared with Windows and Mac (SMB)" }],
    compression: "lz4",
  },
  {
    name: "photos",
    used: 410 * GiB,
    limit: null,
    snapshots: null,
    shared: [{ name: "Photos", via: "Shared with Windows and Mac (SMB)" }],
    compression: "lz4",
  },
  {
    name: "documents",
    used: 64 * GiB,
    limit: null,
    snapshots: 0,
    shared: [],
    compression: "zstd",
  },
];

/** tank's space for files: its own folder's used + available (phase-5-zfs 0.2). */
export const TANK_TOTAL = 6.5 * TiB;
/** What tank's own folder holds outside its file systems. */
export const TANK_OWN = 12 * GiB;

export const spaceParts = (fs: readonly FsFixture[]): SpacePart[] =>
  fs.map((f) => ({ name: f.name, used: f.used, limit: f.limit }));

export const usedOf = (fs: readonly FsFixture[], own: number): number =>
  fs.reduce((sum, f) => sum + f.used, own);

// ---- tank's disks --------------------------------------------------------------------------------

export const TANK_OK: { groups: PoolGroup[]; spares: PoolMember[] } = {
  groups: [
    {
      layout: "mirror",
      members: [member("sdb", "working"), member("sdc", "working")],
    },
    {
      layout: "mirror",
      members: [member("sdd", "working"), member("sde", "working")],
    },
  ],
  spares: [member("sdf", "spare")],
};

export const TANK_MISSING: { groups: PoolGroup[]; spares: PoolMember[] } = {
  groups: [
    {
      layout: "mirror",
      members: [member("sdb", "working"), member("", "missing")],
    },
    {
      layout: "mirror",
      members: [member("sdd", "working"), member("sde", "working")],
    },
  ],
  spares: [],
};

// ---- The other pool ------------------------------------------------------------------------------

export const ARCHIVE_GROUPS: PoolGroup[] = [
  {
    layout: "raidz1",
    members: [
      member("sdg", "working"),
      member("sdh", "working"),
      member("sdi", "working"),
    ],
  },
];
export const ARCHIVE_TOTAL = 6.8 * TiB;

// ---- Snapshots -----------------------------------------------------------------------------------

/** Now, the end of every snapshot line: 5 December 2026, 12:00 local time. */
export const NOW = new Date(2026, 11, 5, 12, 0, 0).getTime();

export interface SnapshotFixture {
  name: string;
  used: number;
}

export const SNAPSHOTS: Record<string, SnapshotFixture[]> = {
  media: [
    { name: "2026-11-28_02-00-00", used: 96 * MiB },
    { name: "2026-11-29_02-00-00", used: 210 * MiB },
    { name: "2026-11-30_02-00-00", used: 54 * MiB },
    { name: "before-upgrade", used: 410 * MiB },
    { name: "2026-12-03_02-00-00", used: 312 * MiB },
    { name: "2026-12-05_02-00-00", used: 147 * MiB },
  ],
  backup: [
    { name: "2026-11-21_03-00-00", used: 1.1 * GiB },
    { name: "2026-11-28_03-00-00", used: 2.4 * GiB },
    { name: "2026-12-05_03-00-00", used: 640 * MiB },
  ],
  documents: [],
};

// ---- ZFS's report --------------------------------------------------------------------------------

export interface ReportDisk {
  path: string;
  state: string;
  read?: number;
  write?: number;
  cksum?: number;
  note?: string;
}

/** zpool status as the plugin returns it, the NAS's own name never in it. */
export function poolReport({
  pool,
  state,
  scan,
  groups,
  spares,
  status,
}: {
  pool: string;
  state: string;
  scan: string[];
  groups: { name: string; state: string; disks: ReportDisk[] }[];
  spares: ReportDisk[];
  status?: string[];
}): string[] {
  const row = (name: string, st: string, r = 0, w = 0, c = 0, note = "") =>
    `${name.padEnd(46)}${st.padEnd(10)}${String(r).padStart(4)}${String(w).padStart(6)}${String(c).padStart(6)}${note ? `  ${note}` : ""}`;
  return [
    `  pool: ${pool}`,
    ` state: ${state}`,
    ...(status ?? []),
    `  scan: ${scan[0] ?? "none requested"}`,
    ...scan.slice(1).map((l) => `        ${l}`),
    "config:",
    "",
    `        ${"NAME".padEnd(46)}${"STATE".padEnd(10)}${"READ".padStart(4)} WRITE CKSUM`,
    `        ${row(pool, state)}`,
    ...groups.flatMap((g) => [
      `          ${row(g.name, g.state).slice(2)}`,
      ...g.disks.map(
        (d) =>
          `            ${row(d.path, d.state, d.read, d.write, d.cksum, d.note).slice(4)}`,
      ),
    ]),
    ...(spares.length > 0
      ? [
          "        spares",
          ...spares.map((d) => `          ${d.path.padEnd(44)}${d.state}`),
        ]
      : []),
    "",
    "errors: No known data errors",
  ];
}
