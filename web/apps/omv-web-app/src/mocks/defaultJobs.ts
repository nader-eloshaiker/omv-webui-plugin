// SPDX-License-Identifier: GPL-3.0-or-later
// The default scenario's Rsync jobs (owner, 2026-12-07: a visual shows in the default mock), so the
// Rsync jobs page opens on a NAS in use: the captured jobs (rsyncGetList.several, rsyncGet.pushSsh and
// rsyncGet.pullRsyncd), each on the default scenario's one shared folder. One goes to another computer
// on Sundays, one comes from another computer's rsync server every night and also deletes, and one
// only does trial runs when started here. Development and test code only (UI-11); a production build
// never imports this module. Documentation values only (AGENTS rule 2).
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { RsyncJobRow } from "@atrium-ui/react-api-omv/generated";
import type { FixedAnswer } from "@atrium-ui/react-api-omv/mocks";

/** A row as the server sends it: the stored password as text (the transport says only whether). */
type Row = Omit<RsyncJobRow, "password"> & { password: string };

const ROWS: readonly Row[] = CONTRACT_EXAMPLES.rsyncGetList.several.value.data;
const FOLDER = CONTRACT_EXAMPLES.shareMgmtGetList.populated.value.data[0];

const PUSH = ROWS[1] as Row;
const PULL = ROWS[2] as Row;

/** The jobs as Rsync.getList lists them. */
const JOBS: Row[] = [
  {
    ...PUSH,
    comment: "",
    src: { sharedfolderref: FOLDER.uuid, uri: "" },
    dest: {
      sharedfolderref: "",
      uri: "alex@backup.example.org:/srv/copies/a4share/",
    },
    minute: "0",
    hour: "1",
    dayofweek: "7",
    srcname: FOLDER.name,
    destname: "alex@backup.example.org:/srv/copies/a4share/",
  },
  {
    ...PULL,
    comment: "Photos from the backup server",
    dest: { sharedfolderref: FOLDER.uuid, uri: "" },
    optiondelete: true,
    destname: FOLDER.name,
  },
  {
    ...PUSH,
    uuid: "00000000-0000-4000-8000-000000000015",
    enable: false,
    comment: "a4share to the test server",
    src: { sharedfolderref: FOLDER.uuid, uri: "" },
    dest: { sharedfolderref: "", uri: "rsync://backup.example.org/test/" },
    optiondryrun: true,
    authentication: "password",
    sshcertificateref: "",
    srcname: FOLDER.name,
    destname: "rsync://backup.example.org/test/",
  },
];

export const DEFAULT_JOB_LIST: FixedAnswer = {
  status: 200,
  value: { total: JOBS.length, data: JOBS },
};

/** One job as Rsync.get answers it: the schedule fields as lists, the side fields flattened. */
export function defaultJob(uuid: unknown): FixedAnswer | null {
  const job = JOBS.find((j) => j.uuid === uuid);
  if (job === undefined) {
    return null;
  }
  const { srcname: _src, destname: _dest, ...stored } = job;
  const list = (value: string) => value.split(",");
  return {
    status: 200,
    value: {
      ...stored,
      minute: list(job.minute),
      hour: list(job.hour),
      month: list(job.month),
      dayofmonth: list(job.dayofmonth),
      dayofweek: list(job.dayofweek),
      ...(job.type === "local" || job.mode === "push"
        ? { srcsharedfolderref: job.src.sharedfolderref }
        : { srcuri: job.src.uri }),
      ...(job.type === "local" || job.mode === "pull"
        ? { destsharedfolderref: job.dest.sharedfolderref }
        : { desturi: job.dest.uri }),
    },
  };
}
