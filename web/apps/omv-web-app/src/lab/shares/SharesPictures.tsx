// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the reach picture in every way the path can run or break (redesign-shares 1), each on the
// plate it stands on in a folder's page. Development only (UI-11).
import {
  Page,
  PageHeader,
  panelClass,
  ReachPicture,
} from "@omv-webui/react-ui-components";
import { type ReachModel, reachProps } from "./reach.ts";

const DATA = { name: "Data drive", free: "1.4 TiB" };
const MEDIA = { name: "Media drive", free: null };
const FAMILY = ["alex", "sam", "robin"];

const CASES: readonly {
  id: string;
  title: string;
  line: string;
  props: ReachModel;
}[] = [
  {
    id: "both",
    title: "Shared both ways",
    line: "Windows and Mac, and Linux computers on the home network; three people.",
    props: {
      storage: DATA,
      folder: "Photos",
      smb: "on",
      nfs: "on",
      nfsWho: "192.0.2.0/24",
      people: FAMILY,
      peopleLine: "2 change, 1 reads",
      guest: false,
    },
  },
  {
    id: "none",
    title: "Not shared yet",
    line: "Both ways dashed; nobody can open it, and that is not a fault.",
    props: {
      storage: DATA,
      folder: "Backups",
      smb: "off",
      nfs: "off",
      people: [],
      guest: false,
    },
  },
  {
    id: "unmounted",
    title: "Its drive is not mounted",
    line: "The line cut at the drive; all after it faded.",
    props: {
      storage: MEDIA,
      folder: "Films",
      smb: "on",
      nfs: "off",
      people: FAMILY,
      peopleLine: "3 change",
      guest: false,
      broken: "notMounted",
    },
  },
  {
    id: "nas-off",
    title: "Off for the whole NAS",
    line: "Set up for Windows and Mac, but sharing is off for the NAS.",
    props: {
      storage: DATA,
      folder: "Photos",
      smb: "nasOff",
      nfs: "off",
      people: FAMILY,
      peopleLine: "2 change, 1 reads",
      guest: false,
    },
  },
  {
    id: "not-running",
    title: "Not running",
    line: "Windows and Mac sharing is on, and its service is not running.",
    props: {
      storage: DATA,
      folder: "Photos",
      smb: "notRunning",
      nfs: "off",
      people: FAMILY,
      peopleLine: "2 change, 1 reads",
      guest: false,
    },
  },
  {
    id: "nobody",
    title: "Nobody yet",
    line: "Shared, guest access off, and no person or group given access.",
    props: {
      storage: DATA,
      folder: "Scans",
      smb: "on",
      nfs: "off",
      people: [],
      guest: false,
    },
  },
  {
    id: "guests",
    title: "Guest access on",
    line: "A choice, not a fault: the ring says anyone on the network.",
    props: {
      storage: DATA,
      folder: "Public",
      smb: "on",
      nfs: "off",
      people: [],
      guest: true,
    },
  },
  {
    id: "pending",
    title: "Saved, not applied",
    line: "The new way in, in the pending stroke, until Apply.",
    props: {
      storage: DATA,
      folder: "Photos",
      smb: "on",
      nfs: "pending",
      nfsWho: "192.0.2.0/24",
      people: FAMILY,
      peopleLine: "2 change, 1 reads",
      guest: false,
    },
  },
];

export function SharesPictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={
          <h1 className="text-title text-foreground">The reach picture</h1>
        }
        subtitle="Storage → folder → ways in → people. Where the path stops, the line is cut and the break is named."
      />
      <div className="lzs-gallery">
        {CASES.map((c) => (
          <figure
            key={c.id}
            className={panelClass({ ground: "plate", className: "lzs-figure" })}
          >
            <ReachPicture {...reachProps(c.props)} />
            <figcaption>
              <strong>{c.title}.</strong> {c.line}
            </figcaption>
          </figure>
        ))}
      </div>
    </Page>
  );
}
