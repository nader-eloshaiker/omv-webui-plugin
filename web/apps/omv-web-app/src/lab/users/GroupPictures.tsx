// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the group picture (redesign-users 1.2) and the home folders picture (1.3) in each of their
// cases, each on the plate it stands on in its page, as the shares pictures screen shows the reach
// picture. Development only (UI-11).
import { Page, PageHeader, panelClass } from "@omv-webui/react-ui-components";
import type { ReactNode } from "react";
import {
  GROUPS,
  PEOPLE,
  groupPictureProps,
  type LabGroup,
} from "./groupData.ts";
import { GroupPicture, type GroupPictureProps } from "./GroupPicture.tsx";
import { HomesPicture } from "./HomesPicture.tsx";

const FAMILY = GROUPS.find((g) => g.name === "family") as LabGroup;
const KIDS = GROUPS.find((g) => g.name === "kids") as LabGroup;
const GUESTS = GROUPS.find((g) => g.name === "guests") as LabGroup;

const EVERYONE = PEOPLE.map((p) => p.name);

const GROUP_CASES: readonly {
  id: string;
  title: string;
  line: string;
  props: GroupPictureProps;
  narrow?: boolean;
}[] = [
  {
    id: "family",
    title: "Members and folders",
    line: "family on its page: three people, two folders, each with its level.",
    props: groupPictureProps(FAMILY, FAMILY),
  },
  {
    id: "kids",
    title: "Another group",
    line: "kids: two people, and Music read only beside Games.",
    props: groupPictureProps(KIDS, KIDS),
  },
  {
    id: "nobody",
    title: "Nobody in it, nothing opened",
    line: "guests: one dashed ring and one dashed folder. Not a fault, so no warning colour.",
    props: groupPictureProps(GUESTS, GUESTS),
  },
  {
    id: "pending",
    title: "Changes not saved",
    line: "kim added and Documents given: dashed in the pending stroke until Save.",
    props: groupPictureProps(FAMILY, FAMILY, {
      members: [...FAMILY.members, "kim"],
      access: { ...FAMILY.access, Documents: "ro" },
    }),
  },
  {
    id: "many",
    title: "More than fit",
    line: "Everyone added and every folder given: five avatars then +2, four folders then the count.",
    props: groupPictureProps(FAMILY, FAMILY, {
      members: EVERYONE,
      access: {
        Photos: "rw",
        Music: "ro",
        Documents: "rw",
        Films: "ro",
        Games: "ro",
      },
    }),
  },
  {
    id: "new",
    title: "Add a group, as it opens",
    line: "The rail before a name: the group dashed, nobody, nothing.",
    props: {
      ...groupPictureProps({ name: "", line: "" }, { members: [], access: {} }),
      group: { name: "", state: "new", placeholder: "Its name" },
    },
  },
  {
    id: "struck",
    title: "Delete the group",
    line: "The delete dialog: the group crossed out, its folders faded, the people kept.",
    props: {
      ...groupPictureProps(FAMILY, FAMILY),
      group: { name: FAMILY.name, line: FAMILY.line, state: "struck" },
      membersLine: "They stay on the NAS",
    },
  },
  {
    id: "column",
    title: "On a phone",
    line: "Below 25rem the row turns into a column; the words keep their size.",
    props: groupPictureProps(FAMILY, FAMILY, {
      members: FAMILY.members,
      access: { ...FAMILY.access, Documents: "ro" },
    }),
    narrow: true,
  },
];

const HOME_PEOPLE = PEOPLE.map((p) => p.name);
const MORE = `and ${String(HOME_PEOPLE.length - 3)} more`;

const HOME_CASES: readonly {
  id: string;
  title: string;
  line: string;
  picture: ReactNode;
}[] = [
  {
    id: "on",
    title: "On, in Homes",
    line: "One private folder per person, each with its lock.",
    picture: (
      <HomesPicture
        state="on"
        folder={{ name: "Homes", drive: "Data drive" }}
        people={HOME_PEOPLE}
        more={MORE}
      />
    ),
  },
  {
    id: "off",
    title: "Off, no folder chosen",
    line: "The chips dashed and faded, the bracket a track.",
    picture: (
      <HomesPicture
        state="off"
        folder={{ name: "", placeholder: "A shared folder" }}
        people={HOME_PEOPLE}
        more={MORE}
        offWords="Home folders are off"
      />
    ),
  },
  {
    id: "off-chosen",
    title: "Off, Homes chosen",
    line: "Before Turn on: the folder is drawn, the home folders not yet.",
    picture: (
      <HomesPicture
        state="off"
        folder={{ name: "Homes", drive: "Data drive" }}
        people={HOME_PEOPLE}
        more={MORE}
        offWords="Home folders are off"
      />
    ),
  },
  {
    id: "broken",
    title: "Its drive is not mounted",
    line: "The line cut at the folder; everything after it faded.",
    picture: (
      <HomesPicture
        state="broken"
        folder={{ name: "Homes", drive: "Data drive" }}
        people={HOME_PEOPLE}
        more={MORE}
        breakWords={["Not", "mounted"]}
      />
    ),
  },
];

export function GroupPictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={
          <h1 className="text-title text-foreground">
            The group and home folder pictures
          </h1>
        }
        subtitle="Members, the group and what it opens; the folder that holds home folders and one private folder per person."
      />
      <div className="lg-gallery">
        {GROUP_CASES.map((c) => (
          <figure
            key={c.id}
            className={panelClass({
              ground: "plate",
              className: c.narrow ? "lg-figure lg-figure-narrow" : "lg-figure",
            })}
          >
            <GroupPicture {...c.props} />
            <figcaption>
              <strong>{c.title}.</strong> {c.line}
            </figcaption>
          </figure>
        ))}
      </div>
      <h2 className="text-section text-foreground lg-gallery-head">
        Home folders
      </h2>
      <div className="lg-gallery">
        {HOME_CASES.map((c) => (
          <figure
            key={c.id}
            className={panelClass({ ground: "plate", className: "lg-figure" })}
          >
            {c.picture}
            <figcaption>
              <strong>{c.title}.</strong> {c.line}
            </figcaption>
          </figure>
        ))}
      </div>
    </Page>
  );
}
