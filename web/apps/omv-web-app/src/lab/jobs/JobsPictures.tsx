// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the copy picture in each of its states (docs/design/redesign-services.md 1.2 and 11), a
// quiet gallery: each picture stands on the page as it does on a job's page, with no plate, and a
// caption of a few words. Only the running one moves. Development only (UI-11).
import { Page, PageHeader } from "@atrium-ui/react-ui-components";
import {
  CopyPicture,
  type CopyPictureProps,
  EmptyCopyPicture,
} from "./CopyPicture.tsx";
import {
  folderSide,
  type LabJob,
  MEDIA_LOCAL,
  MUSIC_PULL,
  PHOTOS_PUSH,
} from "./data.ts";
import { pictureOf } from "./run.ts";

const MEDIA_KEEP: LabJob = { ...MEDIA_LOCAL, deletes: false };

const CASES: readonly {
  id: string;
  caption: string;
  props: CopyPictureProps;
}[] = [
  {
    id: "running",
    caption: "Running now",
    props: pictureOf({
      ...PHOTOS_PUSH,
      session: { state: "running", seconds: 74 },
    }),
  },
  { id: "on", caption: "On a schedule", props: pictureOf(MEDIA_KEEP) },
  { id: "deletes", caption: "Also deletes", props: pictureOf(MEDIA_LOCAL) },
  { id: "trial", caption: "Not on yet", props: pictureOf(MUSIC_PULL) },
  {
    id: "pending",
    caption: "Saved, not applied",
    props: pictureOf({ ...PHOTOS_PUSH, pending: true }),
  },
  {
    id: "broken",
    caption: "Cannot run",
    props: pictureOf({
      ...PHOTOS_PUSH,
      from: { ...folderSide("Photos"), broken: "notMounted" },
    }),
  },
  {
    id: "unlinked",
    caption: "Delete dialog",
    props: pictureOf(MEDIA_KEEP, { state: "unlinked" }),
  },
  {
    id: "new",
    caption: "Add form, empty",
    props: {
      size: "large",
      from: { kind: "new", name: "From" },
      to: { kind: "new", name: "To" },
      when: "Every day at 03:00",
      state: "on",
      deletes: false,
    },
  },
];

export function JobsPictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={<h1 className="text-title text-foreground">The copy picture</h1>}
      />
      <ul className="lzj-gallery">
        {CASES.map((c) => (
          <li key={c.id}>
            <figure className="lzj-gallery-item">
              <CopyPicture {...c.props} />
              <figcaption>{c.caption}</figcaption>
            </figure>
          </li>
        ))}
        <li>
          <figure className="lzj-gallery-item">
            <EmptyCopyPicture />
            <figcaption>No job yet</figcaption>
          </figure>
        </li>
      </ul>
    </Page>
  );
}
