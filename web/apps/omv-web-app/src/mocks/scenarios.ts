// SPDX-License-Identifier: GPL-3.0-or-later
// The mock's scenarios: which of the contract's examples answer, for `pnpm dev:mock` and the tests.
// Development and test code only (UI-11); a production build never imports this module.
//
// The examples hold no state. The one thing tracked here is whether the mock session is signed in,
// so that a reload starts at sign-in and the screens of signing in can be walked: every operation
// outside Session answers 401 until Session.login (or verify) succeeds, and again after logout.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  Answers,
  ExampleName,
  FixedAnswer,
  OperationId,
} from "@atrium-ui/react-api-omv/mocks";
import {
  DASHBOARD_ATTENTION,
  DASHBOARD_SCENARIO_LABELS,
  DASHBOARD_SCENARIOS,
  DASHBOARD_WELCOME_DISMISSED,
  dashboardAnswers,
  dashboardCheckOutput,
  isDashboardScenario,
} from "./dashboardScenarios.ts";
import { DEFAULT_JOB_LIST, defaultJob } from "./defaultJobs.ts";
import {
  DISK_SCENARIO_LABELS,
  DISK_SCENARIOS,
  diskAnswers,
  diskCheckOutput,
  newDiskMockState,
  selfTestOutput,
  storedDriveKinds,
  wipeOutput,
  type DiskMockState,
} from "./diskScenarios.ts";
import {
  FS_SCENARIO_LABELS,
  FS_SCENARIOS,
  fsAnswers,
  fsApplied,
  fsReverted,
  fsStartsPending,
  fsTaskOutput,
  fsWipeAsked,
  fsWiped,
  newFsMockState,
  usesFsMock,
  type FsMockState,
} from "./fsScenarios.ts";
import { withLiveCounters, withLiveSystem } from "./liveFigures.ts";
import {
  behindConnection,
  isNetworkScenario,
  NETWORK_MODULES,
  NETWORK_SCENARIO_LABELS,
  NETWORK_SCENARIOS,
  networkAnswers,
  networkApplied,
  networkApplyStarted,
  networkConnection,
  networkHostname,
  networkReverted,
  networkTaskOutput,
  networkTaskRunning,
  networkTaskStop,
  newNetworkMockState,
  type NetworkMockState,
  type NetworkModule,
} from "./networkScenarios.ts";
import { RAID_SCENARIO_LABELS, RAID_SCENARIOS } from "./raidScenarios.ts";
import {
  isServicesScenario,
  newServicesMockState,
  SERVICES_MODULES,
  SERVICES_SCENARIO_LABELS,
  SERVICES_SCENARIOS,
  servicesAnswers,
  servicesApplied,
  servicesInformationRead,
  servicesReverted,
  servicesStartsPending,
  servicesTaskOutput,
  servicesTaskRunning,
  servicesTaskStop,
  type ServicesMockState,
  type ServicesModule,
} from "./servicesScenarios.ts";
import {
  isSharesScenario,
  newSharesMockState,
  SHARES_MODULES,
  SHARES_SCENARIO_LABELS,
  SHARES_SCENARIOS,
  sharesAnswers,
  sharesApplied,
  sharesReverted,
  type SharesMockState,
  type SharesModule,
} from "./sharesScenarios.ts";
import {
  isUsersScenario,
  newUsersMockState,
  USERS_MODULES,
  USERS_SCENARIO_LABELS,
  USERS_SCENARIOS,
  usersAnswers,
  usersApplied,
  usersReverted,
  usersStartsPending,
  usersStartsSignedIn,
  type UsersMockState,
  type UsersModule,
} from "./usersScenarios.ts";
import {
  ZFS_DIRTY,
  ZFS_SCENARIO_LABELS,
  ZFS_SCENARIOS,
  zfsReplies,
  type ZfsReplies,
} from "./zfsScenarios.ts";

export const SCENARIOS = [
  "admin",
  "user",
  "secondFactor",
  "secondFactorOtherKind",
  "wrongPassword",
  "tooManyAttempts",
  "sessionExpired",
  "pendingChanges",
  "applyFails",
  "idleWarning",
  "builtInAdmin",
  "checklistHidden",
  "alertsConfigured",
  "httpsOn",
  "attention",
  "noSharedFolders",
  "folderProblems",
  "readOnlyAccount",
  "storageWarning",
  "storageFull",
  "storageNoReading",
  "storageRootOnly",
  "storageMany",
  "storageMissing",
  "storageEmpty",
  "disksAllGood",
  "disksMixed",
  "disksEmpty",
  "disksFail",
  "disksUnrecognised",
  "serviceDown",
  "servicesNoneOn",
  "servicePlugin",
  "servicePending",
  "networkTwoPorts",
  "networkVirtual",
  "networkNoIpv6",
  "networkWifiDown",
  "logsLarge",
  "logsHostile",
  "logsFail",
  "logsTooLong",
  "processesBusy",
  "serviceOutputs",
  "serviceOutputsEmpty",
  ...DISK_SCENARIOS,
  ...FS_SCENARIOS,
  ...RAID_SCENARIOS,
  ...ZFS_SCENARIOS,
  ...SHARES_SCENARIOS,
  ...USERS_SCENARIOS,
  ...SERVICES_SCENARIOS,
  ...NETWORK_SCENARIOS,
  ...DASHBOARD_SCENARIOS,
] as const;
export type ScenarioName = (typeof SCENARIOS)[number];

export const isScenarioName = (value: unknown): value is ScenarioName =>
  typeof value === "string" && (SCENARIOS as readonly string[]).includes(value);

const FAMILIES = new Set<string>([
  ...DISK_SCENARIOS,
  ...FS_SCENARIOS,
  ...RAID_SCENARIOS,
  ...ZFS_SCENARIOS,
  ...SHARES_SCENARIOS,
  ...USERS_SCENARIOS,
  ...SERVICES_SCENARIOS,
  ...NETWORK_SCENARIOS,
  ...DASHBOARD_SCENARIOS,
]);
/** The scenarios in the picker's groups. Development words, not the interface's. */
export const SCENARIO_GROUPS: readonly {
  label: string;
  names: readonly ScenarioName[];
}[] = [
  {
    label: "Shell, dashboard and services",
    names: SCENARIOS.filter((n) => !FAMILIES.has(n)),
  },
  { label: "Disks", names: DISK_SCENARIOS },
  { label: "File systems", names: FS_SCENARIOS },
  { label: "RAID", names: RAID_SCENARIOS },
  { label: "ZFS", names: ZFS_SCENARIOS },
  { label: "Shared folders and SMB", names: SHARES_SCENARIOS },
  { label: "Users and groups", names: USERS_SCENARIOS },
  { label: "NFS, rsync and SMB extras", names: SERVICES_SCENARIOS },
  { label: "Network, firewall and proxy", names: NETWORK_SCENARIOS },
  { label: "Dashboard states", names: DASHBOARD_SCENARIOS },
];

/** What each scenario shows, for the picker. Development words, not the interface's. */
export const SCENARIO_LABELS: Record<ScenarioName, string> = {
  admin: "Administrator",
  user: "Normal user",
  secondFactor: "Second factor (one-time code)",
  secondFactorOtherKind: "Second factor of another kind",
  wrongPassword: "Wrong password",
  tooManyAttempts: "Too many attempts",
  sessionExpired: "Session ends after loading",
  pendingChanges: "Administrator, changes pending",
  applyFails: "Administrator, applying fails",
  idleWarning: "Idle warning soon (1-minute timeout)",
  builtInAdmin: "Administrator signed in as admin",
  checklistHidden: "Administrator, set-up checklist hidden",
  alertsConfigured: "Administrator, email alerts set up",
  httpsOn: "Administrator, HTTPS on",
  attention: "Administrator, restart needed and clocks differ",
  noSharedFolders: "Administrator, no shared folders",
  folderProblems: "Administrator, shared folders that cannot be reached",
  readOnlyAccount: "Normal user, account locked",
  storageWarning: "Dashboard: a file system past its warning level",
  storageFull: "Dashboard: a file system full",
  storageNoReading: "Dashboard: a file system with no reading",
  storageRootOnly: "Dashboard: only the system drive",
  storageMany: "Dashboard: more than six file systems",
  storageMissing: "Dashboard: a file system missing",
  storageEmpty: "Dashboard: no file systems",
  disksAllGood: "Disk health: all good, all monitored",
  disksMixed: "Disk health: one of each state",
  disksEmpty: "Disk health: no disk reports",
  disksFail: "Disk health: the check fails",
  disksUnrecognised: "Disk health: an unrecognised reading",
  serviceDown: "Services: one on but not running",
  servicesNoneOn: "Services: none on",
  servicePlugin: "Services: a plugin's service",
  servicePending: "Services: SMB/CIFS saved, not applied",
  networkTwoPorts: "Network: two ports, one unplugged",
  networkVirtual: "Network: twelve virtual interfaces",
  networkNoIpv6: "Network: no IPv6, speed not reported",
  networkWifiDown: "Network: a Wi-Fi interface",
  logsLarge: "System logs: 12,000 entries, the newest 5,000 read",
  logsHostile: "System logs: long and markup-looking lines",
  logsFail: "System logs: reading fails",
  logsTooLong: "System logs: the system log is too long to send",
  processesBusy: "Processes: stopped, zombie, swap, long command",
  serviceOutputs: "Service details: SMB, NFS and SSH in use",
  serviceOutputsEmpty: "Service details: on, nothing to show",
  ...DISK_SCENARIO_LABELS,
  ...FS_SCENARIO_LABELS,
  ...RAID_SCENARIO_LABELS,
  ...ZFS_SCENARIO_LABELS,
  ...SHARES_SCENARIO_LABELS,
  ...USERS_SCENARIO_LABELS,
  ...SERVICES_SCENARIO_LABELS,
  ...NETWORK_SCENARIO_LABELS,
  ...DASHBOARD_SCENARIO_LABELS,
};

/** The scenarios signed in as a normal user. */
const USER_SCENARIOS: readonly ScenarioName[] = ["user", "readOnlyAccount"];

// Session replies with no captured example: written here, in the shape OMV sends (A3, A8).
const NOT_SIGNED_IN: FixedAnswer = {
  status: 401,
  message: "Session not authenticated.",
};
const SESSION_EXPIRED: FixedAnswer = {
  status: 401,
  message: "Session expired.",
};
// A challenge of a kind this interface has no form for (the e-mail code plugin, for one). Not
// captured: no such plugin was installed on the test VM (A10). OMV would also send the stock
// interface's redirect address, which the transport drops; it is left out here.
const OTHER_KIND_CHALLENGE: FixedAnswer = {
  status: 200,
  value: {
    username: "example-2fa",
    status: "challengeRequired",
    challenge: { kind: "emailotp" },
  },
};
// A one-minute timeout, so the idle warning opens after 30 seconds in the browser.
const ONE_MINUTE: FixedAnswer = { status: 200, value: { timeout: 1 } };

// Replies written from the contract's examples for states no capture shows. Each changes only what
// its scenario is about; the rest is the captured example.
const LOGIN = CONTRACT_EXAMPLES.sessionLogin;
const INFO = CONTRACT_EXAMPLES.systemGetInformation;
const ACCOUNT = CONTRACT_EXAMPLES.userMgmtGetUserByContext.user.value;
const FOLDERS = CONTRACT_EXAMPLES.shareMgmtGetList.populated.value;

/** The built-in administrator, whose password the factory one is. */
const BUILT_IN_ADMIN_LOGIN: FixedAnswer = {
  status: 200,
  value: { ...LOGIN.authenticated.value, username: "admin" },
};
const BUILT_IN_ADMIN_ACCOUNT: FixedAnswer = {
  status: 200,
  value: { ...ACCOUNT, name: "admin" },
};
/** An account the administrator has locked (OMV's "disallow user modification"). */
const LOCKED_ACCOUNT: FixedAnswer = {
  status: 200,
  value: { ...ACCOUNT, _readonly: true },
};

const FOLDER = FOLDERS.data[0];

/*
 * The default scenario shows sharing at work (owner, 2026-12-10): its one folder is open to family
 * (read only) and alex (read and change), and shared with Windows and Mac, so the folder's reach
 * picture shows files moving on the SMB route. The captured folder and share, changed only there.
 */
const DEFAULT_FOLDERS: FixedAnswer = {
  status: 200,
  value: {
    ...FOLDERS,
    data: [
      {
        ...FOLDER,
        _used: true,
        privileges: {
          privilege: [
            { type: "group", name: "family", perms: 5 },
            { type: "user", name: "alex", perms: 7 },
          ],
        },
      },
    ],
  },
};
const DEFAULT_SMB_SHARES: FixedAnswer = {
  status: 200,
  value: {
    total: 1,
    data: [
      {
        ...CONTRACT_EXAMPLES.smbGetShareList.one.value.data[0],
        sharedfolderref: FOLDER.uuid,
        sharedfoldername: FOLDER.name,
      },
    ],
  },
};
/** Three folders that cannot be reached, one for each reason OMV reports, beside the healthy one. */
const PROBLEM_FOLDERS: FixedAnswer = {
  status: 200,
  value: {
    total: 4,
    data: [
      FOLDER,
      {
        ...FOLDER,
        uuid: "00000000-0000-4000-8000-000000000011",
        name: "backups",
        comment: "",
        reldirpath: "backups/",
        absdirpath:
          "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000003/backups/",
        description: "backups",
        status: "ENOENT",
      },
      {
        ...FOLDER,
        uuid: "00000000-0000-4000-8000-000000000012",
        name: "photos",
        comment: "",
        reldirpath: "photos",
        absdirpath:
          "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000003/photos",
        description: "photos",
        status: "ENOTDIR",
      },
      {
        ...FOLDER,
        uuid: "00000000-0000-4000-8000-000000000013",
        name: "old-disk",
        comment: "",
        reldirpath: "old/",
        device: "",
        absdirpath: "",
        description: "old-disk",
        status: "ENOENT_DB_MNTENT",
      },
    ],
  },
};

/**
 * The examples were captured at a fixed moment, so their `ts` is in the past. The mock moves it to
 * now, so the dashboard's clock check compares like with like; the "attention" scenario keeps the
 * captured time, so the clocks differ.
 */
function information(
  example: keyof typeof INFO,
  change: { now: boolean; rebootRequired?: boolean },
): FixedAnswer {
  const { status, value } = INFO[example];
  if (status !== 200) {
    return { status, message: value.message };
  }
  return {
    status,
    value: {
      ...value,
      ...(change.now ? { ts: Math.floor(Date.now() / 1000) } : {}),
      ...(change.rebootRequired ? { rebootRequired: true } : {}),
    },
  };
}

/** The one folder matches a search for any of its words; anything else finds nothing (A2). */
function folderSearch(params: unknown): "populated" | "searchNoMatch" {
  const search = (params as { search?: unknown } | null)?.search;
  if (typeof search !== "string" || search === "") {
    return "populated";
  }
  return JSON.stringify(FOLDER).toLowerCase().includes(search.toLowerCase())
    ? "populated"
    : "searchNoMatch";
}

// ---- Phase 5: dashboard and monitoring. Replies written from the captured examples for states the
// test VM does not show; each changes only what its scenario is about.

type Mounted =
  (typeof CONTRACT_EXAMPLES.fileSystemMgmtEnumerateMountedFilesystems.withRoot.value)[number];
const MOUNTED =
  CONTRACT_EXAMPLES.fileSystemMgmtEnumerateMountedFilesystems.withRoot.value;
const DATA_FS: Mounted = MOUNTED[0];
const ROOT_FS: Mounted = MOUNTED[1];
const GIB = 1024 ** 3;

/** A data file system like the captured one, with its own name, size and fill. */
function dataFs(
  n: number,
  label: string,
  percent: number,
  threshold: number,
): Record<string, unknown> {
  const size = 100 * GIB;
  const available = percent < 0 ? -1 : Math.round(size * (1 - percent / 100));
  const id = `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;
  return {
    ...DATA_FS,
    devicename: `sd${String.fromCharCode(97 + n)}1`,
    canonicaldevicefile: `/dev/sd${String.fromCharCode(97 + n)}1`,
    devicefile: `/dev/disk/by-uuid/${id}`,
    uuid: id,
    label,
    mountpoint: `/srv/dev-disk-by-uuid-${id}`,
    size: percent < 0 ? "-1" : String(size),
    available: String(available),
    used: percent < 0 ? "-1" : `${String(percent)}.00 GiB`,
    percentage: percent,
    usagewarnthreshold: threshold,
  };
}

const mounted = (...rows: unknown[]): FixedAnswer => ({
  status: 200,
  value: rows,
});
const MOUNTED_SCENARIOS: Partial<
  Record<ScenarioName, FixedAnswer | "nearlyFull" | "empty">
> = {
  // The ZFS capture was read without the system drive; the dashboard asks for it too.
  fsZfs: mounted(
    ...CONTRACT_EXAMPLES.fileSystemMgmtEnumerateMountedFilesystems.zfs.value,
    ROOT_FS,
  ),
  storageWarning: "nearlyFull",
  storageFull: mounted(dataFs(1, "backups", 100, 0), DATA_FS, ROOT_FS),
  storageNoReading: mounted(dataFs(1, "usb-disk", -1, 85), DATA_FS, ROOT_FS),
  storageRootOnly: mounted(ROOT_FS),
  storageEmpty: "empty",
  storageMany: mounted(
    ROOT_FS,
    ...Array.from({ length: 13 }, (_, i) =>
      dataFs(i + 1, `disk${String(i + 1)}`, 10 + i * 6, i % 2 === 0 ? 85 : 0),
    ),
  ),
};

type SmartDevice = Record<string, unknown> & {
  overallstatus: string;
  monitor: boolean;
};
const SMART_DEVICES = (
  JSON.parse(
    CONTRACT_EXAMPLES.execGetOutput.smartDevicesFinished.value.output,
  ) as {
    data: SmartDevice[];
  }
).data;
const SMART_FINISHED =
  CONTRACT_EXAMPLES.execGetOutput.smartDevicesFinished.value;
const smartHdd = (
  n: number,
  status: string,
  monitor: boolean,
  temperature: string | number,
) => ({
  ...SMART_DEVICES[1],
  devicename: `sd${String.fromCharCode(97 + n)}`,
  canonicaldevicefile: `/dev/sd${String.fromCharCode(97 + n)}`,
  model: "Example HDD 4TB",
  size: "4000787030016",
  temperature,
  overallstatus: status,
  monitor,
});
/** The last poll of a disk-health task whose result is `devices`. */
function smartFinished(devices: readonly unknown[]): FixedAnswer {
  const output = JSON.stringify({ total: devices.length, data: devices });
  return {
    status: 200,
    value: { ...SMART_FINISHED, output, pos: output.length },
  };
}
const SMART_SCENARIOS: Partial<
  Record<ScenarioName, FixedAnswer | "smartManyBadSectorsFinished">
> = {
  disksAllGood: smartFinished([
    { ...SMART_DEVICES[0], monitor: true },
    smartHdd(0, "GOOD", true, "34"),
    smartHdd(1, "GOOD", true, 36),
  ]),
  disksMixed: smartFinished([
    { ...SMART_DEVICES[0], monitor: true },
    smartHdd(0, "BAD_SECTOR", true, "38"),
    smartHdd(1, "BAD_ATTRIBUTE_IN_THE_PAST", false, "41"),
    smartHdd(2, "BAD_SECTOR_MANY", false, 44),
    smartHdd(3, "BAD_ATTRIBUTE_NOW", true, "61"),
    smartHdd(4, "BAD_STATUS", true, ""),
  ]),
  disksEmpty: smartFinished([]),
  disksUnrecognised: smartFinished([
    { ...SMART_DEVICES[0], monitor: true },
    smartHdd(0, "<b>SOMETHING_NEW</b>", true, ""),
  ]),
  // A disk-health task that fails: the last poll is refused, as a failed task's is (A6).
  disksFail: {
    status: 500,
    message:
      "Failed to execute command 'smartctl --xall --json /dev/sda': exit code '2'.",
  },
};

interface Service {
  name: string;
  title: string;
  enabled: boolean;
  running: boolean;
}
const SERVICES = CONTRACT_EXAMPLES.servicesGetStatus.sshOnly.value
  .data as unknown as Service[];
const services = (
  change: Record<string, Partial<Service>>,
  extra: Service[] = [],
): FixedAnswer => {
  const data = [
    ...SERVICES.map((s) => ({ ...s, ...change[s.name] })),
    ...extra,
  ];
  return { status: 200, value: { total: data.length, data } };
};
/**
 * The default scenario's services: SSH, SMB and NFS on and running, as on a NAS in use, so each
 * service's page shows its connection at work without a change of scenario (owner, 2026-12-07).
 */
const DEFAULT_SERVICES = services({
  samba: { enabled: true, running: true },
  nfs: { enabled: true, running: true },
});

const SERVICE_SCENARIOS: Partial<
  Record<ScenarioName, FixedAnswer | "serviceStopped">
> = {
  serviceDown: "serviceStopped",
  servicesNoneOn: services({ ssh: { enabled: false, running: false } }),
  servicePlugin: services({}, [
    { name: "minidlna", title: "DLNA", enabled: true, running: false },
  ]),
  servicePending: services({ samba: { enabled: true, running: false } }),
  serviceOutputs: services({
    samba: { enabled: true, running: true },
    nfs: { enabled: true, running: true },
  }),
  serviceOutputsEmpty: services({
    samba: { enabled: true, running: true },
    nfs: { enabled: true, running: true },
  }),
};

/** System.getInformation with SMB/CIFS saved and not applied. */
function sambaPending(): FixedAnswer {
  const { value } = INFO.adminPendingChanges;
  return {
    status: 200,
    value: {
      ...value,
      ts: Math.floor(Date.now() / 1000),
      dirtyModules: { samba: "SMB/CIFS file sharing." },
    },
  };
}

type Device =
  (typeof CONTRACT_EXAMPLES.networkEnumerateDevicesList.ethernetAndLoopback.value.data)[number];
const DEVICES =
  CONTRACT_EXAMPLES.networkEnumerateDevicesList.ethernetAndLoopback.value.data;
const ETH: Device = DEVICES[0];
const devices = (...rows: unknown[]): FixedAnswer => ({
  status: 200,
  value: { total: rows.length, data: rows },
});
const DASHBOARD_NETWORK: Partial<Record<ScenarioName, FixedAnswer | "wifi">> = {
  networkTwoPorts: devices(...DEVICES, {
    ...ETH,
    uuid: "00000000-0000-4000-8000-000000000007",
    devicename: "enp3s0",
    address: "",
    prefix: -1,
    address6: "",
    prefix6: -1,
    ether: "00:00:5e:00:53:03",
    state: "DOWN",
    link: false,
    speed: -1,
    description: "enp3s0 [00:00:5e:00:53:03]",
  }),
  networkVirtual: devices(
    ...DEVICES,
    ...Array.from({ length: 12 }, (_, i) => ({
      ...DEVICES[1],
      devicename: `veth${String(i).padStart(4, "0")}a`,
      type: "virtual",
      state: "UP",
      speed: 10000,
    })),
  ),
  networkNoIpv6: devices(
    {
      ...ETH,
      address6: "",
      prefix6: -1,
      speed: -1,
      type: "bond",
      devicename: "bond0",
    },
    DEVICES[1],
  ),
  networkWifiDown: "wifi",
};

type LogRow =
  (typeof CONTRACT_EXAMPLES.logFileGetList.syslog.value.data)[number];
const SYSLOG_ROW: LogRow =
  CONTRACT_EXAMPLES.logFileGetList.syslog.value.data[0];
const SYSLOG_TS = SYSLOG_ROW.ts;
const SERVICES_LOGGING = [
  "sshd[812]",
  "systemd[1]",
  "smartd[640]",
  "openmediavault-webgui[85363]",
  "monit[702]",
];
/** The entries of the large syslog. */
const LARGE_SYSLOG_TOTAL = 12_000;
/** A syslog of 12,000 entries, newest line first, one every 30 seconds. */
const LARGE_SYSLOG_ROWS = Array.from({ length: LARGE_SYSLOG_TOTAL }, (_, i) => {
  const rownum = LARGE_SYSLOG_TOTAL - 1 - i;
  const ts = SYSLOG_TS - i * 30;
  return {
    rownum,
    ts,
    date: SYSLOG_ROW.date,
    hostname: SYSLOG_ROW.hostname,
    message: `${SERVICES_LOGGING[rownum % SERVICES_LOGGING.length] ?? ""}: entry ${String(rownum)} of the example log`,
  };
});
/**
 * The large syslog as OMV pages it: `total` is every entry, `data` the page asked for (`start`,
 * `limit`; a null limit is every row). The order is always the newest line first, the order the page
 * asks for.
 */
function largeSyslog(params: unknown): FixedAnswer {
  const { start, limit } = (params ?? {}) as {
    start?: unknown;
    limit?: unknown;
  };
  const from = typeof start === "number" && start >= 0 ? start : 0;
  const rows =
    typeof limit === "number" && limit >= 0
      ? LARGE_SYSLOG_ROWS.slice(from, from + limit)
      : LARGE_SYSLOG_ROWS.slice(from);
  return { status: 200, value: { total: LARGE_SYSLOG_TOTAL, data: rows } };
}
const HOSTILE_SYSLOG: FixedAnswer = {
  status: 200,
  value: {
    total: 4,
    data: [
      {
        ...SYSLOG_ROW,
        rownum: 3,
        message: `kernel: ${"a very long line ".repeat(125)}end`,
      },
      {
        ...SYSLOG_ROW,
        rownum: 2,
        ts: SYSLOG_TS - 1,
        message: '<img src=x onerror="alert(1)"> <script>alert(2)</script>',
      },
      {
        ...SYSLOG_ROW,
        rownum: 1,
        ts: SYSLOG_TS - 2,
        message: "‮right-to-left override, then javascript:alert(3)",
      },
      {
        ...SYSLOG_ROW,
        rownum: 0,
        ts: SYSLOG_TS - 3,
        message: "שלום from a right-to-left message",
      },
    ],
  },
};
const LOG_FAILS: FixedAnswer = {
  status: 500,
  message: "Failed to execute command 'journalctl --no-pager': exit code '1'.",
};
/**
 * A journal of about 100,000 lines on the test VM (journal, 2026-11-22): handling every row runs
 * rpc.php past PHP's 128 MB memory limit, PHP stops it, and the reply is HTTP 500 with an empty body
 * (the error goes only to the web server's log).
 */
const LOG_TOO_LONG: FixedAnswer = { status: 500, rawBody: "" };

type TopInfo = typeof CONTRACT_EXAMPLES.systemGetTopInfo.json.value;
const TOP: TopInfo = CONTRACT_EXAMPLES.systemGetTopInfo.json.value;
const BUSY_TOP: FixedAnswer = {
  status: 200,
  value: {
    ...TOP,
    tasks_total: "176",
    tasks_running: "2",
    tasks_sleeping: "171",
    tasks_stopped: "1",
    tasks_zombie: "2",
    swap_total: "1024.0",
    swap_used: "256.0",
    swap_free: "768.0",
    processes: [
      {
        ...TOP.processes[0],
        PID: "4242",
        USER: "example-user",
        "%CPU": "87.3",
        RES: "1073741824",
        S: "R",
        "TIME+": "123:45.67",
        COMMAND: `/usr/bin/python3 ${"--option=value ".repeat(32)}<b>end</b>`,
      },
      { ...TOP.processes[1], PID: "4243", S: "Z", COMMAND: "defunct-child" },
      { ...TOP.processes[1], PID: "4244", S: "Z", COMMAND: "another-defunct" },
      {
        ...TOP.processes[1],
        PID: "4245",
        S: "T",
        "%CPU": "0.3",
        COMMAND: "paused-job",
      },
      ...TOP.processes,
    ],
  },
};

// ---- Phase 5 users: stateless answers outside the users* stories, from the captured examples.

const LISTED_PEOPLE = CONTRACT_EXAMPLES.userMgmtGetUserList.several.value.data;
const LISTED_GROUPS = CONTRACT_EXAMPLES.userMgmtGetGroupList.several.value.data;
const nameOf = (params: unknown): string => {
  const name = (params as { name?: unknown } | null)?.name;
  return typeof name === "string" ? name : "";
};
/** getUser: a captured person by name, the built-in admin, or OMV's "does not exist". */
function capturedUser(params: unknown): FixedAnswer {
  const name = nameOf(params);
  const found =
    name === "admin"
      ? CONTRACT_EXAMPLES.userMgmtGetUser.builtInAdmin.value
      : LISTED_PEOPLE.find((u) => u.name === name);
  return found === undefined
    ? { status: 500, code: 0, message: `The user '${name}' does not exist.` }
    : { status: 200, value: found };
}
/** getGroup: a captured group by name, the two system groups, or OMV's "does not exist". */
function capturedGroup(params: unknown): FixedAnswer {
  const name = nameOf(params);
  const found =
    name === "_ssh"
      ? CONTRACT_EXAMPLES.userMgmtGetGroup.sshGroup.value
      : name === "openmediavault-admin"
        ? CONTRACT_EXAMPLES.userMgmtGetGroup.adminGroup.value
        : LISTED_GROUPS.find((g) => g.name === name);
  return found === undefined
    ? { status: 500, code: 0, message: `The group '${name}' does not exist.` }
    : { status: 200, value: found };
}

export interface MockSession {
  signedIn: boolean;
  /** A password was accepted and a second factor is awaited (A10). */
  pending: boolean;
  /** The next 401 says the session expired, as OMV's first answer after a timeout does. */
  expiring: boolean;
  /** Configuration changes are saved and not applied. A finished apply or undo clears it. */
  dirty: boolean;
  /** An administrator hid the set-up checklist (WebGui.dismissWelcomeMessage). */
  welcomeDismissed: boolean;
  /** The keys written to the signed-in user's store (WebGui.setLocalStorageItem) this session. */
  localStore: Record<string, string>;
  /** Disk-health or power settings are saved and not applied: the smartmontools module is dirty. */
  smartDirty: boolean;
  /** The modules a file-system or RAID action left dirty, with OMV's descriptions of them. */
  fsDirty: Readonly<Record<string, string>>;
  /** What the disk scenarios remember between calls (diskScenarios.ts). */
  disk: DiskMockState;
  /** What the file-system answers remember (fsScenarios.ts); made with the scenario's answers. */
  fs?: FsMockState;
  /** What the shares answers remember (sharesScenarios.ts), in the shares* stories only. */
  shares?: SharesMockState;
  /** What the users answers remember (usersScenarios.ts), in the users* stories only. */
  users?: UsersMockState;
  /** What the services answers remember (servicesScenarios.ts), in the services stories only. */
  services?: ServicesMockState;
  /** What the network answers remember (networkScenarios.ts), in the network stories only. */
  network?: NetworkMockState;
}

export const newMockSession = (
  signedIn = false,
  dirty = false,
): MockSession => ({
  signedIn,
  pending: false,
  expiring: false,
  dirty,
  welcomeDismissed: false,
  localStore: {},
  smartDirty: false,
  fsDirty: {},
  disk: newDiskMockState(),
});

/** Whether a scenario starts with changes pending. */
export const startsDirty = (name: ScenarioName): boolean =>
  name === "pendingChanges" ||
  name === "applyFails" ||
  name === "servicePending";

/**
 * Whether `pnpm dev:mock` starts a scenario signed in: "Session ends after loading", and
 * usersSelfUnknown, whose boot probe must read (and fail to read) the signed-in name.
 */
export const startsSignedIn = (name: ScenarioName): boolean =>
  name === "sessionExpired" ||
  (isUsersScenario(name) && usersStartsSignedIn(name));

// The handle the contract's apply example returns.
const APPLY_HANDLE = "/tmp/bgstatus7k6uanc46kul3JYrbbi";
// The handle the contract's undo example returns.
const REVERT_HANDLE = CONTRACT_EXAMPLES.configRevertChangesBg.reverted.value;
// The handle the contract's disk health example returns.
const SMART_HANDLE = CONTRACT_EXAMPLES.smartGetListBg.smartDevices.value;
// The handles of the contract's wipe and self-test examples.
const WIPE_HANDLE = CONTRACT_EXAMPLES.diskMgmtWipe.started.value;
const SELF_TEST_HANDLE =
  CONTRACT_EXAMPLES.smartExecuteScheduledTest.started.value;
// The file-system tasks' handles, and the last poll each answers with.
const FS_TASK_OUTPUTS: Readonly<Record<string, ExampleName<"execGetOutput">>> =
  {
    [CONTRACT_EXAMPLES.fileSystemMgmtGetCandidatesBg.started.value]:
      "fsCandidatesFinished",
    [CONTRACT_EXAMPLES.fileSystemMgmtCreate.started.value]:
      "createExt4Finished",
    [CONTRACT_EXAMPLES.fileSystemMgmtCreateBtrfs.started.value]:
      "createBtrfsRaid1Finished",
  };

// The captured run, emptying and blink, outside their stories: each started handle's last poll.
const SERVICES_TASK_OUTPUTS: Readonly<
  Record<string, ExampleName<"execGetOutput">>
> = {
  [CONTRACT_EXAMPLES.rsyncExecute.started.value]: "rsyncRunFinished",
  [CONTRACT_EXAMPLES.smbEmptyRecycleBin.started.value]:
    "emptyRecycleBinFinished",
  [CONTRACT_EXAMPLES.networkIdentify.started.value]: "identifyFinished",
};

// OMV's descriptions of the modules the file-system actions mark dirty (engined/module/*.inc,
// OMV 8.6.1): monit has collectd's words, and quota has none.
const FS_MODULES = {
  fstab: "Management of the file systems to be mounted.",
  collectd: "Statistics collection and monitoring daemon.",
  monit: "Statistics collection and monitoring daemon.",
  quota: "",
} as const;
type FsModule = keyof typeof FS_MODULES;
/** The modules every change to an array marks dirty (observed on the test VM); OMV describes neither. */
const MD_MODULES = { mdadm: "", initramfs: "" } as const;

/** The logs of stock OMV; any other id fails, as on OMV (the plugins' logs are not mocked). */
const CORE_LOGS = new Set([
  "syslog",
  "daemon",
  "auth",
  "messages",
  "boot",
  "dmesg",
  "rsyncd",
  "smartd",
  "dpkg",
  "rsync",
  "apt_term",
  "apt_history",
  "smbdaudit",
]);

/** The captured logs answer as captured; the other stock logs are empty, as smartd was. */
function logFor(
  params: unknown,
): "syslog" | "updates" | "smbAudit" | "empty" | "unknownLog" {
  const id = (params as { id?: unknown } | null)?.id;
  switch (id) {
    case "syslog":
      return "syslog";
    case "apt_term":
      return "updates";
    case "smbdaudit":
      return "smbAudit";
    default:
      return typeof id === "string" && CORE_LOGS.has(id)
        ? "empty"
        : "unknownLog";
  }
}

/** A service that is on but has nothing to report: only whitespace. */
const EMPTY_OUTPUT: FixedAnswer = { status: 200, value: "\n" };

const SIGNED_IN_EXAMPLES = new Set(["authenticated", "authenticatedUser"]);

function signsIn(answer: string | FixedAnswer): boolean {
  if (typeof answer === "string") {
    return SIGNED_IN_EXAMPLES.has(answer);
  }
  const value = answer.value as { status?: unknown } | undefined;
  return answer.status === 200 && value?.status === "authenticated";
}

function challenges(answer: string | FixedAnswer): boolean {
  if (typeof answer === "string") {
    return answer === "challengeRequired";
  }
  const value = answer.value as { status?: unknown } | undefined;
  return answer.status === 200 && value?.status === "challengeRequired";
}

/**
 * The answers of a scenario. `session` is the mock's sign-in state, shared by every answer; start
 * it signed in to skip the sign-in screen. Like OMV, any other call while a second factor is
 * awaited discards the pending login, and Session.verify then answers 401 (A10).
 */
export function scenarioAnswers(
  name: ScenarioName,
  session: MockSession = newMockSession(),
): Answers {
  const user = USER_SCENARIOS.includes(name);
  let ended = false;
  let readsBeforeEnd = 2;

  const login =
    <T extends string>(reply: () => T | FixedAnswer) =>
    (): T | FixedAnswer => {
      const answer = reply();
      session.pending = challenges(answer);
      if (signsIn(answer)) {
        session.signedIn = true;
      }
      return answer;
    };

  const guarded =
    <T extends string>(example: T | FixedAnswer) =>
    (): T | FixedAnswer => {
      session.pending = false;
      if (name === "sessionExpired" && session.signedIn && !ended) {
        // The reads of the boot succeed; the next call finds the session gone, once.
        if (--readsBeforeEnd < 0) {
          ended = true;
          session.signedIn = false;
          session.expiring = true;
        }
      }
      if (!session.signedIn) {
        if (session.expiring) {
          session.expiring = false;
          return SESSION_EXPIRED;
        }
        return NOT_SIGNED_IN;
      }
      return example;
    };

  /** A disk-health or power setting saved: OMV marks the smartmontools module dirty. */
  const smartPending =
    <T extends string>(reply: T) =>
    (): T | FixedAnswer => {
      const answer = guarded(reply)();
      if (answer === reply) {
        session.smartDirty = true;
      }
      return answer;
    };
  /** A file-system action saved: OMV marks these modules dirty (observed on the test VM). */
  const fsPending =
    <T extends string>(reply: T, modules: readonly FsModule[]) =>
    (): T | FixedAnswer => {
      const answer = guarded(reply)();
      if (answer === reply) {
        session.fsDirty = {
          ...session.fsDirty,
          ...Object.fromEntries(modules.map((m) => [m, FS_MODULES[m]])),
        };
      }
      return answer;
    };
  /** A change to an array made: OMV marks the mdadm and initramfs modules dirty (observed). */
  const mdPending =
    <T extends string>(reply: T) =>
    (): T | FixedAnswer => {
      const answer = guarded(reply)();
      if (answer === reply) {
        session.fsDirty = { ...session.fsDirty, ...MD_MODULES };
      }
      return answer;
    };
  /** The modules a shares write marks dirty (observed on the test VM), with OMV's descriptions. */
  const sharesDirty = (modules: readonly SharesModule[]) => {
    session.fsDirty = {
      ...session.fsDirty,
      ...Object.fromEntries(modules.map((m) => [m, SHARES_MODULES[m]])),
    };
  };
  /** A shares write outside the shares* stories: its example, with its modules pending. */
  const sharesPending =
    <T extends string>(reply: T, modules: readonly SharesModule[]) =>
    (): T | FixedAnswer => {
      const answer = guarded(reply)();
      if (answer === reply) {
        sharesDirty(modules);
      }
      return answer;
    };
  // The remembering shares answers (sharesScenarios.ts), in the shares* stories.
  if (isSharesScenario(name) && session.shares === undefined) {
    session.shares = newSharesMockState(name);
  }
  const sharesState = session.shares;
  const sharesReplies =
    sharesState === undefined
      ? undefined
      : sharesAnswers(sharesState, { dirty: sharesDirty });
  /** The remembering shares answer of an operation, behind the sign-in guard. */
  const sharesRead = (
    reply: (call: { params: unknown }) => FixedAnswer,
  ): ((call: { params: unknown }) => FixedAnswer) => {
    return ({ params }) => {
      const gate = guarded<never>({ status: 200 })();
      return gate.status === 200 ? reply({ params }) : gate;
    };
  };
  /** The modules a users write marks dirty (observed on the test VM), with OMV's descriptions. */
  const usersDirty = (modules: readonly UsersModule[]) => {
    session.fsDirty = {
      ...session.fsDirty,
      ...Object.fromEntries(modules.map((m) => [m, USERS_MODULES[m]])),
    };
  };
  /** A users write outside the users* stories: its example, with its modules pending. */
  const usersPending =
    <T extends string>(reply: T, modules: readonly UsersModule[]) =>
    (): T | FixedAnswer => {
      const answer = guarded(reply)();
      if (answer === reply) {
        usersDirty(modules);
      }
      return answer;
    };
  // The remembering users answers (usersScenarios.ts), in the users* stories. They hold their own
  // shared folders, SMB and file systems (the shares mock's state, built for each story).
  if (isUsersScenario(name) && session.users === undefined) {
    session.users = newUsersMockState(name);
    usersDirty(usersStartsPending(name));
  }
  const usersState = session.users;
  const usersReplies =
    usersState === undefined
      ? undefined
      : usersAnswers(usersState, { dirty: usersDirty });
  /** The modules a services write marks dirty (observed on the test VM), with OMV's descriptions. */
  const servicesDirty = (modules: readonly ServicesModule[]) => {
    session.fsDirty = {
      ...session.fsDirty,
      ...Object.fromEntries(modules.map((m) => [m, SERVICES_MODULES[m]])),
    };
  };
  /** A services write outside the services stories: its example, with its modules pending. */
  const servicesPending =
    <T extends string>(reply: T, modules: readonly ServicesModule[]) =>
    (): T | FixedAnswer => {
      const answer = guarded(reply)();
      if (answer === reply) {
        servicesDirty(modules);
      }
      return answer;
    };
  // The remembering services answers (servicesScenarios.ts), in the services stories. They hold their
  // own shared folders, SMB and file systems (the shares mock's state, built for each story).
  if (isServicesScenario(name) && session.services === undefined) {
    session.services = newServicesMockState(name);
    servicesDirty(servicesStartsPending(name));
  }
  const servicesState = session.services;
  const servicesReplies =
    servicesState === undefined
      ? undefined
      : servicesAnswers(servicesState, { dirty: servicesDirty });
  /** Before the pending modules are read: jobsAddFailsCheck's other change (servicesScenarios.ts). */
  const beforePendingRead = () => {
    if (servicesState !== undefined && session.signedIn) {
      servicesInformationRead(servicesState, { dirty: servicesDirty });
    }
  };
  /** The modules a network write marks dirty (observed on the test VM), with OMV's descriptions. */
  const networkDirty = (modules: readonly NetworkModule[]) => {
    session.fsDirty = {
      ...session.fsDirty,
      ...Object.fromEntries(modules.map((m) => [m, NETWORK_MODULES[m]])),
    };
  };
  /** A network write outside the network stories: its example, with its modules pending. */
  const networkPending =
    <T extends string>(reply: T, modules: readonly NetworkModule[]) =>
    (): T | FixedAnswer => {
      const answer = guarded(reply)();
      if (answer === reply) {
        networkDirty(modules);
      }
      return answer;
    };
  // The remembering network answers (networkScenarios.ts), in the network stories.
  if (isNetworkScenario(name) && session.network === undefined) {
    session.network = newNetworkMockState(name);
    networkDirty(session.network.pending);
  }
  const networkState = session.network;
  const networkReplies =
    networkState === undefined
      ? undefined
      : networkAnswers(networkState, { dirty: networkDirty });
  /** The NAS's name in the shares, users, services and network stories (sharesLongHost has a long one). */
  const host =
    sharesState?.host ??
    usersState?.shares.host ??
    servicesState?.shares.host ??
    (networkState === undefined ? undefined : networkHostname(networkState));
  const withHost = (answer: FixedAnswer): FixedAnswer =>
    host === undefined || answer.status !== 200
      ? answer
      : {
          ...answer,
          value: {
            ...(answer.value as object),
            hostname: host,
          },
        };
  /**
   * A ZFS answer (zfsScenarios.ts) outside the zfs* stories: OMV's 404. In the zfs* stories the
   * remembering ZFS answers, merged into the file-system mock's, take their place below.
   */
  const zfsReply = zfsReplies();
  const zfsAnswer =
    <Op extends keyof ZfsReplies>(operationId: Op) =>
    ({
      params,
    }: {
      params: unknown;
    }): ReturnType<ZfsReplies[Op]> | FixedAnswer => {
      // Only a signed-in call reaches the answer.
      const gate = guarded<never>({ status: 200 })();
      if (gate.status !== 200) {
        return gate;
      }
      const answer = zfsReply[operationId]({ params }) as ReturnType<
        ZfsReplies[Op]
      >;
      const modules: readonly FsModule[] | undefined = (
        ZFS_DIRTY as Partial<Record<string, readonly FsModule[]>>
      )[operationId];
      if (modules !== undefined && typeof answer === "string") {
        session.fsDirty = {
          ...session.fsDirty,
          ...Object.fromEntries(modules.map((m) => [m, FS_MODULES[m]])),
        };
      }
      return answer;
    };
  const disk = diskAnswers(name, session.disk);
  const fsMock = usesFsMock(name);
  if (fsMock && session.fs === undefined) {
    session.fs = newFsMockState(name);
    const starts = fsStartsPending(name);
    if (starts.length > 0) {
      session.fsDirty = {
        ...session.fsDirty,
        ...Object.fromEntries(
          starts.map((m) => [m, FS_MODULES[m as FsModule]]),
        ),
      };
    }
  }
  const fsState = session.fs;
  const fsReplies =
    fsMock && fsState !== undefined
      ? fsAnswers(name, fsState, {
          dirty: (modules) => {
            session.fsDirty = {
              ...session.fsDirty,
              ...Object.fromEntries(
                modules.map((m) => [
                  m,
                  m in FS_MODULES ? FS_MODULES[m as FsModule] : "NFS server.",
                ]),
              ),
            };
          },
        })
      : {};
  /** The remembering file-system answer of an operation, behind the sign-in guard. */
  const fsRead =
    (operationId: string) =>
    ({ params }: { params: unknown }): FixedAnswer => {
      const reply = fsReplies[operationId];
      if (reply === undefined) {
        throw new Error(`No file-system answer for ${operationId}`);
      }
      // Only a signed-in call reaches the state.
      const gate = guarded<never>({ status: 200 })();
      return gate.status === 200 ? reply({ params }) : gate;
    };
  /** A disk operation's answer for this scenario, behind the sign-in guard. */
  const diskRead =
    <Op extends OperationId>(operationId: Op) =>
    ({ params }: { params: unknown }): ExampleName<Op> | FixedAnswer => {
      const reply = disk[operationId];
      if (reply === undefined) {
        throw new Error(`No disk answer for ${operationId}`);
      }
      // Each name is one of the operation's examples; scenarios.test.ts checks every answer.
      return guarded(
        (typeof reply === "function" ? reply({ params }) : reply) as
          ExampleName<Op> | FixedAnswer,
      )();
    };
  /** The modules System.getInformation reports, with smartmontools once a disk setting is saved. */
  const withSmartDirty = (answer: FixedAnswer): FixedAnswer => {
    const fs = session.fsDirty;
    if (
      (!session.smartDirty && Object.keys(fs).length === 0) ||
      answer.status !== 200
    ) {
      return answer;
    }
    const value = answer.value as { dirtyModules?: unknown };
    const before =
      session.dirty && value.dirtyModules && !Array.isArray(value.dirtyModules)
        ? (value.dirtyModules as Record<string, string>)
        : {};
    return {
      ...answer,
      value: {
        ...value,
        dirtyModules: {
          ...before,
          ...fs,
          ...(session.smartDirty && {
            smartmontools: "S.M.A.R.T. monitoring of disks.",
          }),
          ...(session.smartDirty && name === "smartAlsoPending"
            ? { nfs: "NFS server." }
            : {}),
        },
      },
    };
  };

  const answers: Answers = {
    sessionLogin: login(() => {
      switch (name) {
        case "user":
        case "readOnlyAccount":
          return "authenticatedUser";
        case "builtInAdmin":
          return BUILT_IN_ADMIN_LOGIN;
        case "secondFactor":
          return "challengeRequired";
        case "secondFactorOtherKind":
          return OTHER_KIND_CHALLENGE;
        case "wrongPassword":
          return "wrongPassword";
        case "tooManyAttempts":
          return "tooManyAttempts";
        default:
          return "authenticated";
      }
    }),
    sessionVerify: () => {
      if (!session.pending) {
        return "noPendingLogin";
      }
      if (name === "tooManyAttempts") {
        return "tooManyAttempts";
      }
      session.pending = false;
      session.signedIn = true;
      return "authenticated";
    },
    sessionLogout: () => {
      session.signedIn = false;
      session.pending = false;
      return "null";
    },
    systemGetInformation: () => {
      beforePendingRead();
      // The processor and memory move from reply to reply (liveFigures.ts), so the live chart draws.
      const live = (answer: FixedAnswer) => withLiveSystem(answer, Date.now());
      return name === "servicePending" && session.dirty
        ? guarded<never>(live(sambaPending()))()
        : guarded<never>(
            live(
              withHost(
                withSmartDirty(
                  information(
                    user
                      ? "user"
                      : session.dirty
                        ? "adminPendingChanges"
                        : name === "checklistHidden" ||
                            DASHBOARD_WELCOME_DISMISSED.has(name) ||
                            session.welcomeDismissed
                          ? "adminWelcomeDismissed"
                          : "admin",
                    {
                      now:
                        name !== "attention" && !DASHBOARD_ATTENTION.has(name),
                      rebootRequired:
                        name === "attention" || DASHBOARD_ATTENTION.has(name),
                    },
                  ),
                ),
              ),
            ),
          )();
    },
    userMgmtGetUserByContext: guarded(
      name === "builtInAdmin"
        ? BUILT_IN_ADMIN_ACCOUNT
        : name === "readOnlyAccount"
          ? LOCKED_ACCOUNT
          : "user",
    ),
    webGuiGetAutoLogoutSettings: guarded(
      name === "idleWarning" ? ONE_MINUTE : user ? "user" : "admin",
    ),
    configIsDirty: () => {
      beforePendingRead();
      return guarded(
        session.dirty ||
          session.smartDirty ||
          Object.keys(session.fsDirty).length > 0
          ? "dirty"
          : "clean",
      )();
    },
    configApplyChangesBg: ({ params }) => {
      const answer = guarded("applied")();
      if (answer === "applied" && networkState !== undefined) {
        networkApplyStarted(networkState, params);
      }
      return answer;
    },
    configRevertChangesBg: guarded("reverted"),
    // The last poll of a task: an apply that fails (A6: HTTP 500 with the Salt log), or a finished
    // apply or undo, after which nothing is pending.
    execGetOutput: ({ params }) => {
      const filename = (params as { filename?: unknown } | null)?.filename;
      if (servicesState !== undefined) {
        const gate = guarded<never>({ status: 200 })();
        const task =
          gate.status === 200
            ? servicesTaskOutput(servicesState, params)
            : undefined;
        if (gate.status !== 200 || task !== undefined) {
          return task ?? gate;
        }
      }
      if (networkState !== undefined) {
        const gate = guarded<never>({ status: 200 })();
        const task =
          gate.status === 200
            ? networkTaskOutput(networkState, params)
            : undefined;
        if (gate.status !== 200 || task !== undefined) {
          return task ?? gate;
        }
      }
      if (filename === SMART_HANDLE) {
        return guarded<ExampleName<"execGetOutput">>(
          diskCheckOutput(name) ??
            dashboardCheckOutput(name) ??
            SMART_SCENARIOS[name] ??
            "smartDevicesFinished",
        )();
      }
      if (filename === WIPE_HANDLE) {
        const answer = guarded<ExampleName<"execGetOutput">>(
          wipeOutput(name, session.disk),
        )();
        if (answer === "wipeFinished" && fsState !== undefined) {
          fsWiped(fsState);
        }
        return answer;
      }
      if (fsState !== undefined) {
        const gate = guarded<never>({ status: 200 })();
        const fsTask =
          gate.status === 200
            ? fsTaskOutput(name, fsState, filename)
            : undefined;
        if (fsTask !== undefined) {
          return fsTask;
        }
      }
      if (filename === SELF_TEST_HANDLE) {
        return guarded<ExampleName<"execGetOutput">>(selfTestOutput(name))();
      }
      const fsTask =
        typeof filename === "string"
          ? (FS_TASK_OUTPUTS[filename] ?? SERVICES_TASK_OUTPUTS[filename])
          : undefined;
      if (fsTask !== undefined) {
        return guarded(fsTask)();
      }
      const apply = filename === APPLY_HANDLE;
      if (apply && name === "applyFails") {
        return guarded("applyFailed")();
      }
      if (sharesState !== undefined && session.signedIn) {
        if (apply && !sharesApplied(sharesState)) {
          return guarded("applyFailed")();
        }
        if (filename === REVERT_HANDLE) {
          sharesReverted(sharesState);
        }
      }
      if (usersState !== undefined && session.signedIn) {
        if (apply && !usersApplied(usersState)) {
          return guarded("applyFailed")();
        }
        if (filename === REVERT_HANDLE) {
          usersReverted(usersState);
        }
      }
      if (servicesState !== undefined && session.signedIn) {
        if (apply && !servicesApplied(servicesState)) {
          return guarded("applyFailed")();
        }
        if (filename === REVERT_HANDLE) {
          servicesReverted(servicesState);
        }
      }
      if (networkState !== undefined && session.signedIn) {
        if (apply) {
          networkApplied(networkState);
        } else if (filename === REVERT_HANDLE) {
          networkReverted(networkState);
        }
      }
      if (apply && fsState !== undefined && session.signedIn) {
        if (!fsApplied(name, fsState)) {
          return guarded("applyFailed")();
        }
      } else if (!apply && fsState !== undefined && session.signedIn) {
        fsReverted(fsState);
      }
      const answer = guarded(apply ? "appliedFinished" : "revertedFinished")();
      if (typeof answer === "string") {
        session.dirty = false;
        session.smartDirty = false;
        session.fsDirty = {};
      }
      return answer;
    },
    execIsRunning: ({ params }) => {
      const gate = guarded<never>({ status: 200 })();
      const own =
        gate.status !== 200
          ? undefined
          : servicesState !== undefined
            ? servicesTaskRunning(servicesState, params)
            : networkState !== undefined
              ? networkTaskRunning(networkState, params)
              : undefined;
      return gate.status !== 200 ? gate : (own ?? "running");
    },
    execStop: ({ params }) => {
      const gate = guarded<never>({ status: 200 })();
      const own =
        gate.status !== 200
          ? undefined
          : servicesState !== undefined
            ? servicesTaskStop(servicesState, params)
            : networkState !== undefined
              ? networkTaskStop(networkState, params)
              : undefined;
      return gate.status !== 200 ? gate : (own ?? "null");
    },
    sshGet: guarded("defaults"),
    // Saving marks ssh and avahi dirty on OMV, so the band appears (Phase 1).
    sshSet: () => {
      const answer = guarded("saved")();
      if (answer === "saved") {
        session.dirty = true;
      }
      return answer;
    },
    shareMgmtGetList: ({ params }) =>
      guarded(
        name === "noSharedFolders"
          ? "empty"
          : name === "folderProblems"
            ? PROBLEM_FOLDERS
            : name === "admin" && folderSearch(params) === "populated"
              ? DEFAULT_FOLDERS
              : folderSearch(params),
      )(),
    webGuiGetSettings: guarded(name === "httpsOn" ? "https" : "http"),
    emailNotificationGet: guarded(
      name === "alertsConfigured" ? "configured" : "notConfigured",
    ),
    systemGetTimeSettings: guarded("defaults"),
    networkGetGeneralSettings: guarded("noDomain"),
    webGuiDismissWelcomeMessage: () => {
      const answer = guarded("null")();
      if (answer === "null") {
        session.welcomeDismissed = true;
      }
      return answer;
    },
    userMgmtSetUserByContext: guarded("saved"),
    userMgmtSetPasswordByContext: guarded("null"),
    // The signed-in user's store: what the scenario starts with, then what was written this session.
    webGuiGetLocalStorageItems: () => {
      const items = { ...storedDriveKinds(name), ...session.localStore };
      return guarded<"empty">(
        Object.keys(items).length === 0
          ? "empty"
          : { status: 200, value: items },
      )();
    },
    webGuiSetLocalStorageItem: (call: { params: unknown }) => {
      const answer = guarded<never>({ status: 200, value: null })();
      const { key, value } = (call.params ?? {}) as {
        key?: unknown;
        value?: unknown;
      };
      if (
        answer.status === 200 &&
        typeof key === "string" &&
        typeof value === "string"
      ) {
        session.localStore = { ...session.localStore, [key]: value };
      }
      return answer;
    },
    // Dashboard and monitoring (Phase 5): the test VM as captured.
    fileSystemMgmtEnumerateMountedFilesystems: guarded(
      MOUNTED_SCENARIOS[name] ?? "withRoot",
    ),
    fileSystemMgmtGetList:
      name === "storageMissing"
        ? guarded("missing")
        : diskRead("fileSystemMgmtGetList"),
    smartGetListBg: guarded("smartDevices"),
    servicesGetStatus: guarded(
      SERVICE_SCENARIOS[name] ??
        (name === "admin" ? DEFAULT_SERVICES : "sshOnly"),
    ),
    // The byte counters move from reply to reply (liveFigures.ts), so the network chart draws.
    networkEnumerateDevicesList: () => {
      const reply = DASHBOARD_NETWORK[name] ?? "ethernetAndLoopback";
      return guarded<never>(
        withLiveCounters(
          typeof reply === "string"
            ? {
                status: 200,
                value:
                  CONTRACT_EXAMPLES.networkEnumerateDevicesList[reply].value,
              }
            : reply,
          Date.now(),
        ),
      )();
    },
    logFileGetList: ({ params }) => {
      const log = logFor(params);
      if (log === "syslog" && name === "logsLarge") {
        return guarded<never>(largeSyslog(params))();
      }
      if (log === "syslog" && name === "logsHostile") {
        return guarded<never>(HOSTILE_SYSLOG)();
      }
      if (log !== "unknownLog" && name === "logsFail") {
        return guarded<never>(LOG_FAILS)();
      }
      if (log === "syslog" && name === "logsTooLong") {
        return guarded<never>(LOG_TOO_LONG)();
      }
      return guarded(log)();
    },
    systemGetTopInfo: guarded(name === "processesBusy" ? BUSY_TOP : "json"),
    // Disks and disk health (Phase 5): the test VM as captured. A saved setting is pending, as on
    // OMV, where each of these marks the smartmontools module dirty.
    diskMgmtEnumerateDevices: guarded("vmDisks"),
    diskMgmtGetList: diskRead("diskMgmtGetList"),
    diskMgmtGetHdParm: guarded("configured"),
    diskMgmtSetHdParm: smartPending("created"),
    diskMgmtWipe: ({ params }) => {
      if (fsState !== undefined && session.signedIn) {
        const devicefile = (params as { devicefile?: unknown } | null)
          ?.devicefile;
        fsWipeAsked(fsState, typeof devicefile === "string" ? devicefile : "");
      }
      return diskRead("diskMgmtWipe")({ params });
    },
    diskMgmtRescan: guarded("null"),
    smartEnumerateDevices: guarded("vmDisks"),
    smartEnumerateMonitoredDevices: guarded("none"),
    smartGetSettings: diskRead("smartGetSettings"),
    smartSetSettings: smartPending("saved"),
    smartGetDeviceSettings: diskRead("smartGetDeviceSettings"),
    smartSetDeviceSettings: smartPending("created"),
    smartGetInformation: diskRead("smartGetInformation"),
    smartGetAttributes: diskRead("smartGetAttributes"),
    smartGetSelfTestLogs: diskRead("smartGetSelfTestLogs"),
    smartGetExtendedInformation: diskRead("smartGetExtendedInformation"),
    smartGetScheduleList: diskRead("smartGetScheduleList"),
    smartGetScheduledTest: guarded("configured"),
    smartSetScheduledTest: smartPending("created"),
    smartDeleteScheduledTest: smartPending("deleted"),
    smartExecuteScheduledTest: guarded("started"),
    // The RAID plugin's arrays: none in the default story; the test VM's 404 (the plugin is not
    // installed) in disksNoRaidPlugin; a mirror on the NAS stories and fsRaid.
    mdMgmtEnumerateDevices: diskRead("mdMgmtEnumerateDevices"),
    // The rest of the RAID plugin (phase 5 RAID design 12), from the test VM as captured, for the
    // stories without the remembering mock (the default story and the fs and RAID scenarios have it,
    // in fsScenarios.ts and raidScenarios.ts). They hold no state: a change answers its example and
    // marks mdadm and initramfs pending, and the reads answer a mirror of sdb and sdc. The menu's
    // probe (getCandidates) answers the 404 where the arrays do.
    mdMgmtGetDetail: guarded("mirror"),
    mdMgmtGetSlaves: guarded("mirror"),
    mdMgmtGetCandidates: guarded(
      name === "disksNoRaidPlugin" ? "notInstalled" : "vmScratch",
    ),
    mdMgmtCreate: mdPending("mirror"),
    mdMgmtAdd: mdPending("spare"),
    mdMgmtGrow: mdPending("reshaping"),
    mdMgmtRemove: mdPending("failed"),
    mdMgmtDelete: mdPending("deleted"),
    mdMgmtSetSyncAction: guarded("null"),
    // The ZFS plugin (phase 5 ZFS design 14): absent by default; a captured pool in the zfs*
    // scenarios.
    zfsListCompressionTypes: zfsAnswer("zfsListCompressionTypes"),
    zfsListPools: zfsAnswer("zfsListPools"),
    zfsGetObjectDetails: zfsAnswer("zfsGetObjectDetails"),
    zfsGetPoolDevices: zfsAnswer("zfsGetPoolDevices"),
    zfsGetPoolStatus: zfsAnswer("zfsGetPoolStatus"),
    zfsGetAllSnapshots: zfsAnswer("zfsGetAllSnapshots"),
    zfsGetEmptyCandidates: zfsAnswer("zfsGetEmptyCandidates"),
    zfsAddPool: zfsAnswer("zfsAddPool"),
    zfsAddObject: zfsAnswer("zfsAddObject"),
    zfsSetProperties: zfsAnswer("zfsSetProperties"),
    zfsQuickSnapshot: zfsAnswer("zfsQuickSnapshot"),
    zfsRollbackSnapshot: zfsAnswer("zfsRollbackSnapshot"),
    zfsDeleteObjectBg: zfsAnswer("zfsDeleteObjectBg"),
    zfsScrubPool: zfsAnswer("zfsScrubPool"),
    zfsStopScrub: zfsAnswer("zfsStopScrub"),
    zfsDeviceReplace: zfsAnswer("zfsDeviceReplace"),
    zfsDeviceOffline: zfsAnswer("zfsDeviceOffline"),
    zfsDeviceOnline: zfsAnswer("zfsDeviceOnline"),
    zfsClearPool: zfsAnswer("zfsClearPool"),
    fileSystemMgmtEnumerateFilesystems: diskRead(
      "fileSystemMgmtEnumerateFilesystems",
    ),
    // File systems (Phase 5): the test VM as captured, with EXT4 just created on its scratch disk
    // and not yet set up. Each task answers its captured last poll through execGetOutput.
    fileSystemMgmtGetMountCandidates: guarded("created"),
    fileSystemMgmtGetCandidatesBg: guarded("started"),
    fileSystemMgmtCreate: guarded("started"),
    fileSystemMgmtCreateBtrfs: guarded("started"),
    fileSystemMgmtSetMountPoint: fsPending("saved", [
      "fstab",
      "collectd",
      "monit",
      "quota",
    ]),
    fileSystemMgmtGrow: guarded("null"),
    // The server applies fstab itself and leaves the other three pending.
    fileSystemMgmtUmountByDir: fsPending("null", [
      "collectd",
      "monit",
      "quota",
    ]),
    fileSystemMgmtGetDetails: guarded("ext4"),
    fsTabGetByFsName: guarded("entry"),
    fsTabSet: fsPending("saved", ["monit"]),
    // The remembering file-system answers (fsScenarios.ts), in the default story and the fs scenarios.
    ...Object.fromEntries(
      Object.keys(fsReplies).map((operationId) => [
        operationId,
        fsRead(operationId),
      ]),
    ),
    // Shared folders, access and SMB (phase 5 shares design 11): stateless captured examples outside
    // the shares* stories, each write marking what it marks on the VM; the remembering answers below in
    // the shares* stories.
    shareMgmtGetCandidates: guarded("dataOnly"),
    shareMgmtSet: sharesPending("created", ["sharedfolders", "systemd"]),
    shareMgmtSetPrivileges: sharesPending("saved", [
      "sharedfolders",
      "systemd",
    ]),
    shareMgmtDelete: sharesPending("removed", [
      "sharedfolders",
      "systemd",
      "task",
    ]),
    userMgmtGetUserList: guarded("several"),
    userMgmtGetGroupList: guarded("several"),
    // On in the default scenario, so its page shows sharing at work (owner, 2026-12-07).
    smbGetSettings: guarded(name === "admin" ? "on" : "off"),
    smbSetSettings: sharesPending("turnedOn", ["samba", "avahi"]),
    smbGetShareList: guarded(name === "admin" ? DEFAULT_SMB_SHARES : "none"),
    smbSetShare: sharesPending("created", ["samba", "avahi"]),
    smbDeleteShare: sharesPending("removed", ["samba", "avahi"]),
    ...(sharesReplies === undefined
      ? {}
      : Object.fromEntries(
          Object.entries(sharesReplies).map(([operationId, reply]) => [
            operationId,
            sharesRead(reply),
          ]),
        )),
    smbGetStats: () =>
      guarded(
        name === "servicePending" && session.dirty
          ? "pendingChanges"
          : // SMB/CIFS is on and running in these scenarios, so it reports its connections.
            name === "serviceOutputs" || name === "serviceDown"
            ? "connected"
            : name === "serviceOutputsEmpty"
              ? EMPTY_OUTPUT
              : "disabled",
      )(),
    nfsGetStats: guarded(
      name === "serviceOutputs"
        ? "exports"
        : name === "serviceOutputsEmpty"
          ? EMPTY_OUTPUT
          : "disabled",
    ),
    // The pending changes of the mock are the ssh and avahi modules (adminPendingChanges), so only
    // SSH's details wait for them, as on OMV.
    sshGetStats: () =>
      guarded(
        session.dirty && name !== "servicePending"
          ? "pendingChanges"
          : name === "serviceOutputs"
            ? "connected"
            : "noConnections",
      )(),
    // People, groups and home folders (phase 5 users design 15): stateless captured examples outside
    // the users* stories, each write marking what it marks on the VM; the remembering answers below in
    // the users* stories.
    userMgmtGetUser: ({ params }) => guarded<never>(capturedUser(params))(),
    userMgmtSetUser: ({ params }) =>
      LISTED_PEOPLE.some((u) => u.name === nameOf(params))
        ? usersPending("changed", ["postfix", "ssh"])()
        : usersPending("created", ["postfix"])(),
    userMgmtDeleteUser: usersPending("deleted", ["postfix", "ssh"]),
    userMgmtGetGroup: ({ params }) => guarded<never>(capturedGroup(params))(),
    userMgmtSetGroup: ({ params }) =>
      LISTED_GROUPS.some((g) => g.name === nameOf(params))
        ? usersPending("changed", ["samba"])()
        : guarded("created")(),
    userMgmtDeleteGroup: guarded("deleted"),
    userMgmtGetSettings: guarded("off"),
    userMgmtSetSettings: ({ params }) =>
      (params as { enable?: unknown } | null)?.enable === true
        ? usersPending("turnedOn", ["samba"])()
        : usersPending("turnedOff", ["samba"])(),
    ...(usersReplies === undefined
      ? {}
      : Object.fromEntries(
          Object.entries(usersReplies).map(([operationId, reply]) => [
            operationId,
            sharesRead(reply),
          ]),
        )),
    // NFS, the rsync server, copy jobs and the rest of SMB (phase 5 services design 16): stateless
    // captured examples outside the services stories, each write marking what it marks on the VM; the
    // remembering answers below in the services stories.
    nfsGetSettings: guarded(name === "admin" ? "on" : "off"),
    nfsSetSettings: ({ params }) =>
      (params as { enable?: unknown } | null)?.enable === true
        ? servicesPending("turnedOn", ["avahi", "nfs"])()
        : servicesPending("turnedOff", ["avahi", "nfs"])(),
    nfsGetShareList: guarded("none"),
    nfsGetShare: guarded("one"),
    nfsSetShare: servicesPending("created", [
      "avahi",
      "collectd",
      "fstab",
      "monit",
      "nfs",
      "quota",
    ]),
    nfsDeleteShare: servicesPending("removed", [
      "avahi",
      "collectd",
      "fstab",
      "monit",
      "nfs",
      "quota",
    ]),
    rsyncdGetSettings: guarded("off"),
    rsyncdSetSettings: ({ params }) =>
      (params as { enable?: unknown } | null)?.enable === true
        ? servicesPending("turnedOn", ["avahi", "rsyncd"])()
        : servicesPending("turnedOff", ["avahi", "rsyncd"])(),
    rsyncdGetModuleList: guarded("none"),
    rsyncdGetModule: guarded("withSignIn"),
    rsyncdSetModule: servicesPending("created", ["rsyncd"]),
    rsyncdDeleteModule: servicesPending("removed", ["rsyncd"]),
    // The default scenario shows the Rsync jobs page on a NAS in use (defaultJobs.ts).
    rsyncGetList: guarded(name === "admin" ? DEFAULT_JOB_LIST : "none"),
    rsyncGet: ({ params }) =>
      guarded(
        (name === "admin"
          ? defaultJob((params as { uuid?: unknown } | null)?.uuid)
          : null) ?? "local",
      )(),
    rsyncSet: servicesPending("created", ["rsync"]),
    rsyncDelete: servicesPending("deleted", ["rsync"]),
    rsyncExecute: guarded("started"),
    // The shares and users stories answer it from their remembered shares (sharesScenarios.ts).
    smbGetShare:
      sharesReplies?.smbGetShare !== undefined
        ? sharesRead(sharesReplies.smbGetShare)
        : usersReplies?.smbGetShare !== undefined
          ? sharesRead(usersReplies.smbGetShare)
          : guarded("stock"),
    smbEmptyRecycleBin: guarded("started"),
    certificateMgmtGetSshList: guarded("none"),
    ...(servicesReplies === undefined
      ? {}
      : Object.fromEntries(
          Object.entries(servicesReplies).map(([operationId, reply]) => [
            operationId,
            sharesRead(reply),
          ]),
        )),
    // The name, interfaces, firewall and proxy (phase 5 network design 17): stateless captured examples
    // outside the network stories, each write marking what it marks on the VM; the remembering answers
    // below in the network stories.
    networkSetGeneralSettings: networkPending("saved", [
      "avahi",
      "hostname",
      "hosts",
      "postfix",
      "samba",
      "systemd-networkd",
    ]),
    networkIdentify: guarded("started"),
    networkGetInformation: guarded("port"),
    networkGetInterfaceList: guarded("onePort"),
    networkGetInterface: guarded("dhcp"),
    networkDeleteInterface: networkPending("removed", [
      "avahi",
      "collectd",
      "halt",
      "hosts",
      "issue",
      "systemd-networkd",
      "task",
    ]),
    networkGetEthernetCandidates: guarded("none"),
    networkGetWirelessCandidates: guarded("none"),
    networkGetVlanCandidates: guarded("onePort"),
    networkEnumerateBondSlaves: guarded("newBond"),
    networkEnumerateBridgeSlaves: guarded("newBridge"),
    networkSetEthernetIface: networkPending("changed", [
      "avahi",
      "halt",
      "hosts",
      "issue",
      "systemd-networkd",
    ]),
    networkSetWirelessIface: networkPending("created", [
      "avahi",
      "collectd",
      "halt",
      "hosts",
      "issue",
      "systemd-networkd",
    ]),
    networkSetBondIface: networkPending("created", [
      "avahi",
      "collectd",
      "halt",
      "hosts",
      "issue",
      "systemd-networkd",
    ]),
    networkSetVlanIface: networkPending("created", [
      "avahi",
      "collectd",
      "halt",
      "hosts",
      "issue",
      "systemd-networkd",
    ]),
    networkSetBridgeIface: networkPending("created", [
      "avahi",
      "collectd",
      "halt",
      "hosts",
      "issue",
      "systemd-networkd",
    ]),
    networkGetProxy: guarded("none"),
    networkSetProxy: networkPending("saved", ["apt", "profile"]),
    iptablesGetRules: guarded("none"),
    iptablesGetRules6: guarded("none"),
    iptablesGetRule: guarded("one"),
    iptablesSetRule: networkPending("created", ["iptables"]),
    iptablesSetRules: networkPending("reordered", ["iptables"]),
    iptablesSetRules6: networkPending("replaced", ["iptables"]),
    iptablesDeleteRule: networkPending("removed", ["iptables"]),
    ...(networkReplies === undefined
      ? {}
      : Object.fromEntries(
          Object.entries(networkReplies).map(([operationId, reply]) => [
            operationId,
            sharesRead(reply),
          ]),
        )),
  };
  if (isDashboardScenario(name)) {
    // The dashboard's states: its reads answer the scenario's NAS, behind the sign-in guard.
    for (const [operationId, reply] of Object.entries(dashboardAnswers(name))) {
      (answers as Record<string, unknown>)[operationId] = ({
        params,
      }: {
        params: unknown;
      }) =>
        guarded<never>(
          typeof reply === "function" ? reply({ params }) : reply,
        )();
    }
  }
  if (networkState === undefined) {
    return answers;
  }
  // In the network stories every call goes through the connection, which an apply may cut (1.5).
  return behindConnection(answers, () =>
    networkConnection(networkState, {
      applied: () => {
        session.dirty = false;
        session.smartDirty = false;
        session.fsDirty = {};
      },
      signOut: () => {
        session.signedIn = false;
        session.expiring = true;
      },
    }),
  );
}
