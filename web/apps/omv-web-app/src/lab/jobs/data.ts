// SPDX-License-Identifier: GPL-3.0-or-later
// The copy job prototypes' NAS (docs/design/redesign-services.md 7 to 9): its shared folders, SSH keys
// and three jobs, and the words the pages say about them, quoted from phase-5-services.md 0.6, 0.7,
// 5, 7 and 8. Development only (UI-11). Documentation values only (AGENTS rule 2): the host `nas`,
// backup.example.org, 192.0.2.0/24. Every figure stands for a backend read the contract names:
// folders and free space from ShareMgmt.getList, jobs from Rsync.getList, keys from
// CertificateMgmt.getSshList, the session's run from Exec.getOutput. No password is held anywhere.
import {
  defaultScheduleValue,
  type ScheduleFieldValue,
} from "@omv-webui/react-ui-components";
import { readTrial } from "../../services/trialOutput.ts";

export type Note = (text: string) => void;

// ---- The NAS -----------------------------------------------------------------------------------

export interface LabFolder {
  name: string;
  drive: string;
  free: string;
  size: string;
  /** Share of the drive in use, 0 to 1, for the choice rows' bar. */
  used: number;
}

export const FOLDERS: readonly LabFolder[] = [
  {
    name: "Photos",
    drive: "Data drive",
    free: "1.4 TiB",
    size: "3.6 TiB",
    used: 0.61,
  },
  {
    name: "Music",
    drive: "Media drive",
    free: "2.1 TiB",
    size: "3.6 TiB",
    used: 0.42,
  },
  {
    name: "Media",
    drive: "Media drive",
    free: "2.1 TiB",
    size: "3.6 TiB",
    used: 0.42,
  },
  {
    name: "Backup",
    drive: "Backup drive",
    free: "5.2 TiB",
    size: "7.3 TiB",
    used: 0.29,
  },
];

export const folderNamed = (name: string): LabFolder =>
  FOLDERS.find((f) => f.name === name) ?? (FOLDERS[0] as LabFolder);

/** A public key is not a secret; this one is visibly made up. */
export const SSH_KEYS = [
  {
    comment: "example-key",
    publicKey:
      "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExampleOnlyNotARealKeyExampleOnlyNotAReal example-key",
  },
  {
    comment: "backup-key",
    publicKey:
      "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAnotherExampleKeyNotRealAnotherExampleKey backup-key",
  },
] as const;

// ---- A job -------------------------------------------------------------------------------------

export interface FolderSide {
  kind: "folder";
  folder: string;
  /** The shared folder is gone (services 0.3), or its drive is not mounted. */
  broken?: "gone" | "notMounted";
}
export interface ComputerSide {
  kind: "computer";
  host: string;
  /** The folder on it, or the rsync server's folder and the folder inside it. */
  path: string;
  via: "ssh" | "rsyncd";
  user: string;
  port: number;
  /** Over SSH: the key's comment. */
  key?: string;
  /** Through its rsync server: whether a password is set (the transport says only that, 0.8). */
  passwordSet?: boolean;
}
export type Side = FolderSide | ComputerSide;

export type When =
  | { kind: "manual" }
  | { kind: "daily"; hour: number; minute: number }
  | { kind: "weekly"; weekday: number; hour: number; minute: number }
  | { kind: "monthly"; day: number; hour: number; minute: number }
  | { kind: "hourly"; minute: number };

export interface LabJob {
  id: string;
  note: string;
  from: Side;
  to: Side;
  when: When;
  deletes: boolean;
  trialOnly: boolean;
  /** `--remove-source-files` in the classic interface's extra options (services 0.6). */
  removesSource?: boolean;
  email: boolean;
  /** Saved in this session and not applied yet. */
  pending?: boolean;
  /** Its run in this session (Exec.getOutput). */
  session?: { state: "running" | "succeeded" | "failed"; seconds: number };
}

export const folderSide = (folder: string): FolderSide => ({
  kind: "folder",
  folder,
});

export const PHOTOS_PUSH: LabJob = {
  id: "photos",
  note: "Photos to backup.example.org",
  from: folderSide("Photos"),
  to: {
    kind: "computer",
    host: "backup.example.org",
    path: "/srv/copies/photos",
    via: "ssh",
    user: "backup",
    port: 22,
    key: "example-key",
  },
  when: { kind: "weekly", weekday: 7, hour: 1, minute: 0 },
  deletes: false,
  trialOnly: false,
  email: true,
};

export const MEDIA_LOCAL: LabJob = {
  id: "media",
  note: "",
  from: folderSide("Media"),
  to: folderSide("Backup"),
  when: { kind: "daily", hour: 3, minute: 0 },
  deletes: true,
  trialOnly: false,
  email: false,
};

export const MUSIC_PULL: LabJob = {
  id: "music",
  note: "Music from backup.example.org",
  from: {
    kind: "computer",
    host: "backup.example.org",
    path: "music",
    via: "rsyncd",
    user: "backup",
    port: 873,
    passwordSet: true,
  },
  to: folderSide("Music"),
  when: { kind: "manual" },
  deletes: false,
  trialOnly: true,
  email: false,
};

export const JOBS: readonly LabJob[] = [PHOTOS_PUSH, MEDIA_LOCAL, MUSIC_PULL];

// ---- Words (services 0.2, 0.6, 0.7) -------------------------------------------------------------

export const direction = (job: Pick<LabJob, "from" | "to">) =>
  job.from.kind === "computer"
    ? "pull"
    : job.to.kind === "computer"
      ? "push"
      : "local";

/** "Photos", or "/srv/copies/photos on backup.example.org" (services 22: a side is never its URI). */
export const sideName = (side: Side): string =>
  side.kind === "folder" ? side.folder : `${side.path} on ${side.host}`;

/** The short name a picture or a dialog title uses: the folder, or the computer. */
export const sideShort = (side: Side): string =>
  side.kind === "folder" ? side.folder : side.host;

/** Services 0.2: the note when there is one, otherwise "{{src}} to {{dest}}". */
export const jobName = (job: Pick<LabJob, "note" | "from" | "to">): string =>
  job.note.trim() || `${sideName(job.from)} to ${sideName(job.to)}`;

/** Services 0.6's sentence, with "from" and "to", never a position alone. */
export function directionSentence(job: Pick<LabJob, "from" | "to">): string {
  const { from, to } = job;
  if (from.kind === "folder" && to.kind === "folder") {
    return `Copies the files of ${from.folder} into ${to.folder}, both on this NAS.`;
  }
  if (from.kind === "folder" && to.kind === "computer") {
    return `Copies the files of ${from.folder} from this NAS to ${to.path} on ${to.host}.`;
  }
  if (from.kind === "computer" && to.kind === "folder") {
    return `Copies the files of ${from.path} on ${from.host} into ${to.folder} on this NAS.`;
  }
  return "Choose both sides to see what this job does.";
}

export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
export const WEEKDAYS_SHORT = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const two = (n: number) => String(n).padStart(2, "0");
const time = (h: number, m: number) => `${two(h)}:${two(m)}`;

/** Services 0.7's words. */
export function whenWords(when: When): string {
  switch (when.kind) {
    case "manual":
      return "Only when started here";
    case "daily":
      return `Every day at ${time(when.hour, when.minute)}`;
    case "weekly":
      return `Every ${WEEKDAYS[when.weekday - 1] ?? "Sunday"} at ${time(when.hour, when.minute)}`;
    case "monthly":
      return `On day ${String(when.day)} of every month at ${time(when.hour, when.minute)}`;
    case "hourly":
      return `Every hour at ${String(when.minute)} minutes past`;
  }
}

/** "every Sunday at 01:00" inside a sentence. */
export const whenInSentence = (when: When): string => {
  const words = whenWords(when);
  return words.charAt(0).toLowerCase() + words.slice(1);
};

/** How the NAS reaches the other computer, under the picture's line. */
export function howWords(job: Pick<LabJob, "from" | "to">): string | null {
  const remote = job.from.kind === "computer" ? job.from : job.to;
  if (remote.kind !== "computer") {
    return null;
  }
  if (remote.via === "ssh") {
    return `over SSH, with ${remote.key ?? "a key"}`;
  }
  return `${job.from.kind === "computer" ? "from" : "to"} its rsync server, as ${remote.user}`;
}

/** The technical columns' stored address. */
export function storedAddress(side: ComputerSide): string {
  return side.via === "ssh"
    ? `${side.user}@${side.host}:${side.path}/`
    : `rsync://${side.user}@${side.host}/${side.path}/`;
}

export function signInWords(side: ComputerSide): string {
  return side.via === "ssh"
    ? `SSH key ${side.key ?? ""}`
    : `rsync sign-in ${side.user}`;
}

export const remoteOf = (job: Pick<LabJob, "from" | "to">) =>
  job.from.kind === "computer"
    ? job.from
    : job.to.kind === "computer"
      ? job.to
      : null;

/** What happens to files only at the destination, said on a job's page (redesign 8.1). */
export const deletesSentence = (job: Pick<LabJob, "from" | "to">) =>
  `Each run deletes the files in ${sideShort(job.to)} that are not in ${sideShort(job.from)}.`;

/** Where the copies go, for the list's groups (redesign 7). */
export const groupOf = (job: LabJob) =>
  job.to.kind === "computer"
    ? "to"
    : job.from.kind === "computer"
      ? "from"
      : "within";

export const GROUP_WORDS = {
  to: "To other computers",
  within: "Within this NAS",
  from: "From other computers",
} as const;

export function seconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${String(m)} min ${String(s)} s` : `${String(s)} s`;
}

export const listWords = (names: readonly string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1] ?? ""}`;

// ---- The schedule field, both ways -------------------------------------------------------------

export function scheduleOf(when: When): ScheduleFieldValue {
  const base: ScheduleFieldValue = { ...defaultScheduleValue };
  switch (when.kind) {
    case "manual":
      return { ...base, mode: "manual" };
    case "daily":
      return {
        ...base,
        frequency: "daily",
        hour: String(when.hour),
        minute: String(when.minute),
      };
    case "weekly":
      return {
        ...base,
        frequency: "weekly",
        weekday: String(when.weekday),
        hour: String(when.hour),
        minute: String(when.minute),
      };
    case "monthly":
      return {
        ...base,
        frequency: "monthly",
        day: String(when.day),
        hour: String(when.hour),
        minute: String(when.minute),
      };
    case "hourly":
      return { ...base, frequency: "hourly", minute: String(when.minute) };
  }
}

/** The field's value in services 0.7's words; Custom in the custom sentence's short form. */
export function whenOfSchedule(value: ScheduleFieldValue): When | "custom" {
  if (value.mode === "manual") {
    return { kind: "manual" };
  }
  const hour = Number(value.hour);
  const minute = Number(value.minute);
  switch (value.frequency) {
    case "hourly":
      return { kind: "hourly", minute };
    case "daily":
      return { kind: "daily", hour, minute };
    case "weekly":
      return { kind: "weekly", weekday: Number(value.weekday), hour, minute };
    case "monthly":
      return { kind: "monthly", day: Number(value.day), hour, minute };
    case "custom":
      return "custom";
  }
}

export function scheduleWords(value: ScheduleFieldValue): string {
  const when = whenOfSchedule(value);
  if (when !== "custom") {
    return whenWords(when);
  }
  const c = value.custom;
  const at = (v: string, every: string) => (v === "*" ? every : v);
  return `In ${at(c.month === "*" ? "*" : (MONTHS[Number(c.month) - 1] ?? c.month), "every month")}, on ${at(
    c.day === "*" ? "*" : `day ${c.day}`,
    "every day",
  )}, on ${at(
    c.weekday === "*" ? "*" : (WEEKDAYS[Number(c.weekday) - 1] ?? c.weekday),
    "every weekday",
  )}, at ${at(c.hour, "every hour")}, at ${at(c.minute, "every")} minutes past`;
}

export const sameSchedule = (a: ScheduleFieldValue, b: ScheduleFieldValue) =>
  JSON.stringify({ ...a, stored: false }) ===
  JSON.stringify({ ...b, stored: false });

export const SCHEDULE_LABELS = {
  legend: "When",
  manual: "Only when I start it",
  schedule: "On a schedule",
  frequency: "How often",
  frequencies: {
    hourly: "Every hour",
    daily: "Every day",
    weekly: "Every week",
    monthly: "Every month",
    custom: "Custom",
  },
  at: "At",
  hour: "Hour",
  minute: "Minute",
  weekday: "On",
  day: "On day",
  dayNote: "Months without this day are skipped.",
  minutesPast: "At minutes past",
  custom: {
    minute: "Minute",
    hour: "Hour",
    day: "Day of the month",
    month: "Month",
    weekday: "Weekday",
  },
  every: {
    minute: "Every minute",
    hour: "Every hour",
    day: "Every day",
    month: "Every month",
    weekday: "Every weekday",
  },
  customNote:
    "With both a day of the month and a weekday, it runs on days that are either.",
} as const;

export const NAS_CLOCK = "Times are the NAS's clock, Europe/Berlin.";

// ---- The session's output ----------------------------------------------------------------------

const DISK = "/srv/dev-disk-by-uuid-…";

/** A real run's output: the job script's lines round rsync's, as Exec.getOutput gives them. */
export const PUSH_RUN_LINES: readonly string[] = [
  `Please wait, syncing <${DISK}/Photos/> to <backup@backup.example.org:/srv/copies/photos/> ...`,
  "",
  "sending incremental file list",
  "2026/",
  "2026/11/",
  "2026/11/IMG_4102.jpg",
  "2026/11/IMG_4103.jpg",
  "2026/11/IMG_4107.jpg",
  "2026/11/IMG_4111.heic",
  "2026/11/IMG_4112.heic",
  "2026/11/VID_4113.mp4",
  "2026/12/",
  "2026/12/IMG_4120.jpg",
  "2026/12/IMG_4121.jpg",
  "2026/12/IMG_4124.jpg",
  "2026/12/IMG_4126.heic",
  "2026/12/IMG_4130.jpg",
  "2026/12/VID_4131.mp4",
  "albums/holiday/",
  "albums/holiday/beach-01.jpg",
  "albums/holiday/beach-02.jpg",
  "albums/holiday/harbour.jpg",
  "albums/holiday/market.jpg",
  "",
  "sent 1,204,881,302 bytes  received 4,410 bytes  9,412,328.97 bytes/sec",
  "total size is 412,880,113,004  speedup is 342.67",
  "The synchronisation has completed successfully.",
];

/** A trial of Media to Backup with deletion: what it would copy and the lines it would delete. */
export const MEDIA_TRIAL_LINES: readonly string[] = [
  `Please wait, syncing <${DISK}/Media/> to <${DISK}/Backup/> ...`,
  "",
  "sending incremental file list",
  "deleting old-tv/episode-07.mkv",
  "deleting old-tv/episode-06.mkv",
  "deleting old-tv/episode-05.mkv",
  "deleting old-tv/",
  "deleting notes/shopping.txt",
  "deleting notes/",
  "deleting downloads/setup.exe",
  "deleting downloads/manual.pdf",
  "deleting downloads/",
  "deleting desktop.ini",
  "films/",
  "films/holiday-2025.mp4",
  "films/school-play.mp4",
  "series/",
  "series/garden/episode-01.mkv",
  "series/garden/episode-02.mkv",
  "series/garden/episode-03.mkv",
  "series/garden/episode-04.mkv",
  "series/garden/episode-05.mkv",
  "series/garden/episode-06.mkv",
  "radio/",
  "radio/evening-news.mp3",
  "radio/quiz-night.mp3",
  "",
  "sent 2,118 bytes  received 1,203 bytes  6,642.00 bytes/sec",
  "total size is 1,412,880,113,004  speedup is 425,438,079.80 (DRY RUN)",
  "The synchronisation has completed successfully.",
];

/** The same trial without deletion. */
export const KEEP_TRIAL_LINES: readonly string[] = MEDIA_TRIAL_LINES.filter(
  (line) => !line.startsWith("deleting "),
);

export const MEDIA_TRIAL = readTrial(MEDIA_TRIAL_LINES);
export const KEEP_TRIAL = readTrial(KEEP_TRIAL_LINES);

export const HOST_KEY_LINES: readonly string[] = [
  `Please wait, syncing <${DISK}/Photos/> to <backup@backup.example.org:/srv/copies/photos/> ...`,
  "Host key verification failed.",
  "rsync: connection unexpectedly closed (0 bytes received so far) [sender]",
  "rsync error: unexplained error (code 255) at io.c(232) [sender=3.2.7]",
];

/** A trial of the push to a new folder on the other computer: everything is copied, nothing deleted. */
export const PUSH_TRIAL_LINES: readonly string[] = PUSH_RUN_LINES.map((line) =>
  line
    .replace("/srv/copies/photos/", "/srv/copies/family-photos/")
    .replace(
      /^sent .*/u,
      "sent 3,412 bytes  received 1,018 bytes  8,860.00 bytes/sec",
    )
    .replace(/speedup is .*/u, "speedup is 93,201.38 (DRY RUN)"),
);
export const PUSH_TRIAL = readTrial(PUSH_TRIAL_LINES);

/** The task log's words for a copy job's output. */
export const TASK_WORDS = {
  copyLabel: "Copy output",
  copiedLabel: "Output copied",
  selectedLabel: "Output selected. Press Ctrl+C to copy.",
  download: { label: "Download output", fileName: "copy-job.log" },
  emptyLabel: "Waiting for output…",
};

/** A new job's schedule (services D4): every day at 03:00. */
export const defaultWhen: When = { kind: "daily", hour: 3, minute: 0 };
