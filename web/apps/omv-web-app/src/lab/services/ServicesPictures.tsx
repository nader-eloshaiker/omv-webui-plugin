// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the door picture in every way a door can stand (redesign-services 1.1 and 11), each on
// the plate it stands on in a service's page, at the large size and the compact one, and one door to
// try: turn it off and on, and save and apply. Development only (UI-11).
import {
  Button,
  Page,
  PageHeader,
  PageSection,
  panelClass,
} from "@omv-webui/react-ui-components";
import { useState } from "react";
import { DoorPicture, type DoorPictureProps } from "./DoorPicture.tsx";
import {
  NFS_ITEMS,
  RSYNC_ITEMS,
  SMB_ITEMS,
  SSH_PEOPLE,
  smbDoor,
  sshDoor,
} from "./serviceData.ts";

interface Case {
  id: string;
  title: string;
  line: string;
  props: Omit<DoorPictureProps, "size">;
}

const CASES: readonly Case[] = [
  {
    id: "smb-running",
    title: "Windows and Mac sharing, running",
    line: "Four folders come through, each with who can open it; Public lets in anyone on the network, in the warning label.",
    props: smbDoor("running", SMB_ITEMS),
  },
  {
    id: "smb-off",
    title: "Off",
    line: "The door dashed and shut, the line cut with the muted mark. The folders stay set up, drawn back and faded.",
    props: smbDoor("off", SMB_ITEMS),
  },
  {
    id: "smb-not-running",
    title: "On, not running",
    line: "The line cut with the critical mark; everything after it faded.",
    props: smbDoor("notRunning", SMB_ITEMS),
  },
  {
    id: "smb-pending",
    title: "Turned on, not applied",
    line: "Every line in the pending stroke, and Not applied yet under the door.",
    props: {
      ...smbDoor("running", SMB_ITEMS.slice(0, 3)),
      pending: true,
      stateWord: "Not applied yet",
    },
  },
  {
    id: "smb-nothing",
    title: "On, nothing shared yet",
    line: "One dashed folder beside the door, in the warning label.",
    props: smbDoor("running", []),
  },
  {
    id: "nfs",
    title: "Linux sharing",
    line: "The tower and the media box; under each folder its widest entry. Any computer is warned.",
    props: {
      kind: "nfs",
      knock: ["Linux computers", "and media players"],
      door: "NFS",
      state: "running",
      stateWord: "Running",
      items: NFS_ITEMS,
    },
  },
  {
    id: "rsync",
    title: "The rsync server",
    line: "Another NAS knocks on port 873. Not encrypted is a fact of the door, on its line; a lock where a sign-in is asked.",
    props: {
      kind: "rsync",
      knock: ["Other computers", "with rsync"],
      door: "rsync",
      port: "Port 873",
      state: "running",
      stateWord: "Running",
      lineWord: "Not encrypted",
      items: RSYNC_ITEMS,
    },
  },
  {
    id: "ssh-both",
    title: "SSH, with a key or a password",
    line: "Both gates solid; the people who may sign in through the door.",
    props: sshDoor({ key: true, password: true }, SSH_PEOPLE),
  },
  {
    id: "ssh-keys",
    title: "SSH, keys only",
    line: "The password gate dashed; the line runs through the key.",
    props: sshDoor({ key: true, password: false }, SSH_PEOPLE),
  },
  {
    id: "ssh-root",
    title: "root may sign in with a password",
    line: "The root account in the warning stroke beside the people: a choice, warned, not a fault.",
    props: sshDoor({ key: true, password: true }, SSH_PEOPLE, true),
  },
  {
    id: "ssh-none",
    title: "Both ways of signing in off",
    line: "Both gates dashed and the line cut: nobody can sign in.",
    props: {
      ...sshDoor({ key: false, password: false }, SSH_PEOPLE),
      state: "nobody",
      stateWord: "Nobody can sign in",
    },
  },
  {
    id: "ssh-firewall",
    title: "Blocked by the firewall",
    line: "The line cut with the warning mark before the door; what is after it faded.",
    props: {
      ...sshDoor({ key: true, password: true }, SSH_PEOPLE),
      state: "blocked",
      stateWord: "Blocked by the firewall",
    },
  },
  {
    id: "ssh-nobody",
    title: "Nobody may sign in yet",
    line: "Nobody is in the SSH group: one dashed person beside the door.",
    props: sshDoor({ key: true, password: true }, []),
  },
];

/** One door to try: the switch draws or retracts the line, Save and apply runs the light once. */
function TryIt() {
  const [on, setOn] = useState(true);
  const [light, setLight] = useState(0);
  return (
    <figure
      className={panelClass({ ground: "plate", className: "lzs-figure" })}
    >
      <DoorPicture
        {...smbDoor(on ? "running" : "off", SMB_ITEMS.slice(0, 3))}
        light={light}
      />
      <figcaption>
        <strong>Try it.</strong> Turning the door on draws the line through it
        and the folders fan out; off, the line retracts to the cut. Saving a
        change that applies runs one light from the computers to the folders.
        With Animations reduced, each is a crossfade.
      </figcaption>
      <div className="ls-figure-actions">
        <Button
          variant="neutral"
          size="sm"
          onClick={() => {
            setOn((v) => !v);
          }}
        >
          {on ? "Turn the door off" : "Turn the door on"}
        </Button>
        <Button
          variant="neutral"
          size="sm"
          disabled={!on}
          onClick={() => {
            setLight((n) => n + 1);
          }}
        >
          Save and apply
        </Button>
      </div>
    </figure>
  );
}

export function ServicesPictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={<h1 className="text-title text-foreground">The door picture</h1>}
        subtitle="Who knocks, the door, and what it lets them reach. Where the door is shut the line is cut at the door and says why."
      />
      <PageSection heading="Large, beside a service's answer">
        <div className="ls-gallery">
          <TryIt />
          {CASES.map((c) => (
            <figure
              key={c.id}
              className={panelClass({
                ground: "plate",
                className: "lzs-figure",
              })}
            >
              <DoorPicture {...c.props} size="large" />
              <figcaption>
                <strong>{c.title}.</strong> {c.line}
              </figcaption>
            </figure>
          ))}
        </div>
      </PageSection>
      <PageSection heading="Compact, at 390px">
        <p className="ls-section-lead">
          No words under the folders and people; the page's table says them.
        </p>
        <div className="ls-gallery" data-size="compact">
          {CASES.map((c) => (
            <figure
              key={c.id}
              className={panelClass({
                ground: "plate",
                className: "lzs-figure",
              })}
            >
              <DoorPicture {...c.props} size="compact" />
              <figcaption>
                <strong>{c.title}.</strong>
              </figcaption>
            </figure>
          ))}
        </div>
      </PageSection>
    </Page>
  );
}
