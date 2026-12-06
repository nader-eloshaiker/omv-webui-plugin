// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the access picture in every case (docs/design/redesign-users.md 1.1), each on the plate it
// stands on in a person's page, as the shares lab shows the reach picture. Development only (UI-11).
import {
  AccessPicture,
  type AccessPicturePerson,
  type AccessPictureRoute,
  Page,
  PageHeader,
  panelClass,
} from "@omv-webui/react-ui-components";
import {
  accessRoutes,
  FOLDERS,
  initials,
  type Level,
  ownEntries,
  personNamed,
} from "./peopleData.ts";
import { ACCESS_WORDS } from "./peoplePictureWords.ts";

const stored = (name: string) => ({
  own: ownEntries(name),
  groups: personNamed(name).groups,
});

const who = (name: string, extra: Partial<AccessPicturePerson> = {}) => {
  const p = personNamed(name);
  return {
    name: p.name,
    initials: initials(p.name),
    admin: p.admin,
    ssh: p.ssh,
    ...extra,
  };
};

const everything: Record<string, Level> = Object.fromEntries(
  FOLDERS.map((f) => [f.name, f.name === "Games" ? "ro" : "rw"]),
);

const CASES: readonly {
  id: string;
  title: string;
  line: string;
  person: AccessPicturePerson;
  routes: readonly AccessPictureRoute[];
  size?: "compact";
}[] = [
  {
    id: "routes",
    title: "Their own access and a group",
    line: "alex's own choices decide Music, Documents and Films; Photos comes through family. Music stands only on the own row, where it is decided.",
    person: who("alex"),
    routes: accessRoutes(stored("alex")),
  },
  {
    id: "admin",
    title: "Administrator, may sign in over SSH",
    line: "Control of the NAS is a badge on the person, in the ink stroke: a choice, not a fault.",
    person: who("lee"),
    routes: accessRoutes(stored("lee")),
  },
  {
    id: "blocked",
    title: "Blocked",
    line: "sam's own entry for Music is stored as 0: struck through on the own row, though both groups give it.",
    person: who("sam"),
    routes: accessRoutes(stored("sam")),
  },
  {
    id: "nothing-more",
    title: "A group that decides nothing more",
    line: "If sam also had their own choice for Games, every folder kids gives would be decided elsewhere.",
    person: who("sam"),
    routes: accessRoutes({
      own: { ...ownEntries("sam"), Games: "ro" },
      groups: personNamed("sam").groups,
    }),
  },
  {
    id: "guests",
    title: "Guest access on",
    line: "Games lets in anyone on the network, said under its level in the warning label.",
    person: who("jo"),
    routes: accessRoutes(stored("jo")),
  },
  {
    id: "nothing",
    title: "Nothing yet",
    line: "No route opens anything: one empty dashed folder. It is the page's What to do now.",
    person: who("kim"),
    routes: accessRoutes(stored("kim")),
  },
  {
    id: "pending",
    title: "A change not saved",
    line: "kids switched on and Documents raised to read and change: the new route and the changed chip in the pending stroke.",
    person: who("alex"),
    routes: accessRoutes(
      {
        own: { ...ownEntries("alex"), Documents: "rw" },
        groups: ["family", "kids"],
      },
      stored("alex"),
    ),
  },
  {
    id: "more",
    title: "More than four on one route",
    line: "Four chips, then the count of the rest. The section lists them all.",
    person: who("example-admin"),
    routes: accessRoutes({ own: everything, groups: [] }),
  },
  {
    id: "compact",
    title: "Compact, at 390px",
    line: "Chips only, no level words; the own route says Own.",
    person: who("alex"),
    routes: accessRoutes(stored("alex")),
    size: "compact",
  },
  {
    id: "new",
    title: "In the add form, before a name",
    line: "The plate dashed until the person is named; nothing opens yet.",
    person: { name: "Their name", initials: "", state: "new" },
    routes: [],
  },
];

export function PeoplePictures() {
  return (
    <Page className="max-w-6xl">
      <PageHeader
        title={
          <h1 className="text-title text-foreground">The access picture</h1>
        }
        subtitle="The person, the routes their access takes, and the folders each route decides. A folder stands once, on the row of the route that decides it."
      />
      <div className="lzs-gallery">
        {CASES.map((c) => (
          <figure
            key={c.id}
            className={panelClass({ ground: "plate", className: "lzs-figure" })}
          >
            <AccessPicture
              person={c.person}
              routes={c.routes}
              words={ACCESS_WORDS}
              size={c.size ?? "large"}
            />
            <figcaption>
              <strong>{c.title}.</strong> {c.line}
            </figcaption>
          </figure>
        ))}
      </div>
    </Page>
  );
}
