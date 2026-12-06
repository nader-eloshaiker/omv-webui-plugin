// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the copy picture in every state of docs/design/redesign-services.md 1.2 and 11, as a row
// (the list) and large (a job's page and the add rail), each on the plate it stands on. Development
// only (UI-11).
import {
  Page,
  PageHeader,
  PageSection,
  panelClass,
} from "@omv-webui/react-ui-components";
import {
  CopyPicture,
  type CopyPictureProps,
  GhostCopyPicture,
} from "./CopyPicture.tsx";
import {
  folderSide,
  type LabJob,
  MEDIA_LOCAL,
  MEDIA_TRIAL,
  MUSIC_PULL,
  PHOTOS_PUSH,
} from "./data.ts";
import { pictureOf } from "./run.ts";

interface Case {
  id: string;
  title: string;
  line: string;
  props: CopyPictureProps;
  narrow?: boolean;
}

const MEDIA_KEEP: LabJob = { ...MEDIA_LOCAL, deletes: false };
const PULL_SSH: LabJob = {
  ...MUSIC_PULL,
  from: {
    kind: "computer",
    host: "backup.example.org",
    path: "/srv/shared/music",
    via: "ssh",
    user: "backup",
    port: 22,
    key: "example-key",
  },
  trialOnly: false,
  when: { kind: "monthly", day: 15, hour: 3, minute: 0 },
};

const CASES: readonly Case[] = [
  {
    id: "push",
    title: "To another computer",
    line: "Photos, from this NAS, over SSH with example-key; the files only there are kept.",
    props: pictureOf(PHOTOS_PUSH),
  },
  {
    id: "local",
    title: "Within this NAS, keeping",
    line: "Both ends carry This NAS; files only in Backup stand.",
    props: pictureOf(MEDIA_KEEP),
  },
  {
    id: "pull",
    title: "From another computer",
    line: "The other computer is the source; the NAS's side is the destination. A long schedule wraps on the chip.",
    props: pictureOf(PULL_SSH),
  },
  {
    id: "deleting",
    title: "Also deletes",
    line: "Files only in Backup are struck in the warning stroke: each run deletes them.",
    props: pictureOf(MEDIA_LOCAL),
  },
  {
    id: "manual",
    title: "Off: only when started here",
    line: "Not on a schedule, so the line is dashed; the chip says when it runs.",
    props: pictureOf({ ...MEDIA_KEEP, when: { kind: "manual" } }),
  },
  {
    id: "trial",
    title: "Trial runs only",
    line: "Dashed, and the chip says so with the warning shape: it copies nothing yet.",
    props: pictureOf(MUSIC_PULL),
  },
  {
    id: "gone",
    title: "A folder gone",
    line: "The line is cut at the source with the critical mark.",
    props: pictureOf({
      ...MEDIA_KEEP,
      from: { ...folderSide("Media"), broken: "gone" },
    }),
  },
  {
    id: "not-mounted",
    title: "Its drive not mounted",
    line: "The same cut, saying why. The job fails until the drive is back.",
    props: pictureOf({
      ...PHOTOS_PUSH,
      from: { ...folderSide("Photos"), broken: "notMounted" },
    }),
  },
  {
    id: "pending",
    title: "Saved, not applied",
    line: "The line in the pending stroke until Apply.",
    props: pictureOf({ ...PHOTOS_PUSH, pending: true }),
  },
  {
    id: "running",
    title: "Running in this session",
    line: "One file at a time travels the line until the run ends. Reduced motion: Running on the chip.",
    props: pictureOf({
      ...PHOTOS_PUSH,
      session: { state: "running", seconds: 74 },
    }),
  },
  {
    id: "removes",
    title: "Removes the source's files",
    line: "Set in the classic interface's extra options: the source's files are struck too.",
    props: pictureOf({ ...MEDIA_KEEP, removesSource: true }),
  },
  {
    id: "trial-result",
    title: "After a trial, with deletions",
    line: "One struck file per listed deletion, five at most, then the count.",
    props: pictureOf(MEDIA_LOCAL, {
      state: "trial",
      deleteCount: MEDIA_TRIAL.deleteCount,
    }),
  },
  {
    id: "unlinked",
    title: "In the delete dialog",
    line: "The line struck, both ends kept: deleting the job touches no file.",
    props: pictureOf(PHOTOS_PUSH, { state: "unlinked", deletes: false }),
  },
  {
    id: "new",
    title: "In the add form, before a choice",
    line: "Both plates dashed until chosen; the schedule is already the default.",
    props: {
      size: "large",
      from: { kind: "new", name: "What to copy" },
      to: { kind: "new", name: "Where it goes" },
      when: "Every day at 03:00",
      state: "on",
      deletes: false,
    },
  },
  {
    id: "narrow",
    title: "Stacked, as at 390px",
    line: "The source above, the line downward, the destination below.",
    props: pictureOf(PHOTOS_PUSH),
    narrow: true,
  },
];

const ROWS: readonly { id: string; title: string; props: CopyPictureProps }[] =
  [
    { id: "push", title: "To another computer", props: pictureOf(PHOTOS_PUSH) },
    { id: "local", title: "Within this NAS", props: pictureOf(MEDIA_LOCAL) },
    {
      id: "pull",
      title: "From another computer, trial runs only",
      props: pictureOf(MUSIC_PULL),
    },
    {
      id: "manual",
      title: "Only when started here",
      props: pictureOf({ ...MEDIA_KEEP, when: { kind: "manual" } }),
    },
    {
      id: "pending",
      title: "Saved, not applied",
      props: pictureOf({ ...PHOTOS_PUSH, pending: true }),
    },
    {
      id: "not-mounted",
      title: "Its drive not mounted",
      props: pictureOf({
        ...PHOTOS_PUSH,
        from: { ...folderSide("Photos"), broken: "notMounted" },
      }),
    },
    {
      id: "running",
      title: "Running in this session",
      props: pictureOf({
        ...PHOTOS_PUSH,
        session: { state: "running", seconds: 74 },
      }),
    },
  ];

export function JobsPictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={<h1 className="text-title text-foreground">The copy picture</h1>}
        subtitle="The source, the way the files travel with the schedule on it, and the destination with what happens to files only there. The words beside each picture say the direction with from and to."
      />
      <PageSection heading="Row, in the list">
        <ul className="lzj-rows-gallery">
          {ROWS.map((r) => (
            <li key={r.id}>
              <CopyPicture {...r.props} size="row" />
              <span className="lzj-rows-caption">{r.title}</span>
            </li>
          ))}
        </ul>
      </PageSection>
      <PageSection heading="Large, on a job's page and in the add rail">
        <div className="lzs-gallery">
          {CASES.map((c) => (
            <figure
              key={c.id}
              className={panelClass({
                ground: "plate",
                className: c.narrow
                  ? "lzs-figure lzj-figure-narrow"
                  : "lzs-figure",
              })}
            >
              <CopyPicture {...c.props} />
              <figcaption>
                <strong>{c.title}.</strong> {c.line}
              </figcaption>
            </figure>
          ))}
          <figure
            className={panelClass({ ground: "plate", className: "lzs-figure" })}
          >
            <div className="lzj-ghost-wrap">
              <GhostCopyPicture />
            </div>
            <figcaption>
              <strong>No job yet.</strong> The list's empty state: a ghost
              folder, the way, a ghost drive. Nothing moves.
            </figcaption>
          </figure>
        </div>
      </PageSection>
    </Page>
  );
}
