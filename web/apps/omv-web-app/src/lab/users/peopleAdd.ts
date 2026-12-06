// SPDX-License-Identifier: GPL-3.0-or-later
// Add a person's pure logic (docs/design/redesign-users.md 4): the name rules of users 0.6, the
// problems a press of Add finds, the rail's summary sentences and the run's steps, on the people
// prototypes' fixtures. Development only (UI-11). The password is never in a sentence (UI-6).
import type { PersonForm, Sentence } from "../forms/model.ts";
import {
  decide,
  FOLDERS,
  GROUPS,
  HOST,
  LEVEL_WORDS,
  PEOPLE,
} from "./peopleData.ts";

const RESERVED = [
  "admin",
  "administrator",
  "root",
  "guest",
  "nobody",
  "users",
  "everyone",
];

/** One message at a time, in users 0.6's order. */
export function addNameProblem(raw: string): string | null {
  const name = raw.trim();
  if (name === "") {
    return "Give them a name to sign in with.";
  }
  if (Array.from(name).length > 32) {
    return "Use 1 to 32 characters.";
  }
  if (!/^[a-z][a-z0-9._-]*$/u.test(name)) {
    return "Use small letters a to z, digits, and . _ or -, starting with a letter.";
  }
  if (RESERVED.includes(name)) {
    return `${name} is a name the NAS or Windows keeps for itself. Choose another name.`;
  }
  if (name === "add") {
    return `${name} is the address of “Add a person” in this interface, so a person cannot be called that. Choose another name.`;
  }
  // alex is the person the lab's add states add, so the fixture's alex does not count as taken.
  if (PEOPLE.some((p) => p.name === name && p.name !== "alex")) {
    return `There is already a person called ${name}.`;
  }
  if (GROUPS.some((g) => g.name === name)) {
    return `There is already a group called ${name}. Choose a name no group uses, so the two cannot be confused.`;
  }
  return null;
}

export type AddField = "name" | "password" | "again";

export function addProblems(
  form: PersonForm,
): { field: AddField; text: string }[] {
  const out: { field: AddField; text: string }[] = [];
  const name = addNameProblem(form.name);
  if (name) {
    out.push({ field: "name", text: name });
  }
  if (!form.password) {
    out.push({
      field: "password",
      text: "Enter a password, or press Suggest a strong password.",
    });
  } else if (
    !form.revealed &&
    !form.suggested &&
    form.again !== form.password
  ) {
    out.push({ field: "again", text: "The two passwords are not the same." });
  }
  return out;
}

/** What the form gives, folder by folder, from its own rows and the groups switched on. */
export const addAccess = (form: PersonForm) => decide(form.own, form.groups);

/** "Photos (read and change) and Music (read only)": folder names bold, levels plain. */
function folderParts(list: readonly { folder: string; level: string }[]) {
  return list.flatMap((a, i) => [
    a.folder,
    ` (${a.level})${
      i === list.length - 1 ? "" : i === list.length - 2 ? " and " : ", "
    }`,
  ]);
}

const wordsList = (items: readonly string[]) =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1] ?? ""}`;

/** The rail's summary (redesign-users 4). `parts` alternate plain and bold, starting plain. */
export function addSentences(form: PersonForm): Sentence[] {
  const name = form.name.trim();
  const who = form.who.trim();
  const subject = name || "They";
  const out: Sentence[] = [
    {
      id: "adds",
      icon: "made",
      parts: name
        ? ["Adds ", who || name, ", who signs in as ", name, "."]
        : ["Adds a person who can sign in to this NAS."],
    },
  ];
  const d = addAccess(form).filter((x) => x.level === "rw" || x.level === "ro");
  if (d.length === 0) {
    out.push({
      id: "opens",
      icon: "people",
      parts: ["Cannot open any shared folder yet. You can give access later."],
    });
  } else {
    const viaGroups = [
      ...new Set(
        d
          .map((x) => x.via)
          .filter((v): v is string => v !== null && v !== "own"),
      ),
    ];
    for (const g of viaGroups) {
      const list = d
        .filter((x) => x.via === g)
        .map((x) => ({ folder: x.folder, level: LEVEL_WORDS[x.level] }));
      const parts = ["Can open ", ...folderParts(list)];
      parts[parts.length - 1] = `${parts[parts.length - 1] ?? ""}, through `;
      parts.push(g, ".");
      out.push({ id: `via-${g}`, icon: "people", parts });
    }
    const own = d
      .filter((x) => x.via === "own")
      .map((x) => ({ folder: x.folder, level: LEVEL_WORDS[x.level] }));
    if (own.length > 0) {
      const parts = [
        viaGroups.length > 0 ? "Can also open " : "Can open ",
        ...folderParts(own),
      ];
      parts[parts.length - 1] =
        `${parts[parts.length - 1] ?? ""}, given to ${subject === "They" ? "them" : subject} alone.`;
      out.push({ id: "own", icon: "people", parts });
    }
  }
  out.push(
    form.role === "admin"
      ? {
          id: "role",
          icon: "warning",
          tone: "warning",
          parts: [
            "Is an administrator: can change every setting on this NAS, and read and delete every file.",
          ],
        }
      : {
          id: "role",
          icon: "nas",
          parts: ["Cannot change the NAS's settings."],
        },
  );
  if (form.ssh) {
    out.push({
      id: "ssh",
      icon: "nas",
      parts: ["May sign in over SSH and use the NAS's command line."],
    });
  }
  out.push({
    id: "effect",
    icon: "effect",
    parts: name
      ? ["Takes effect when you press ", `Add ${name}`, "."]
      : ["Takes effect when you press ", "Add person", "."],
  });
  return out;
}

/** The run's steps (users 6.4), in order; access only when any was chosen. */
export function addSteps(form: PersonForm): { id: string; label: string }[] {
  const name = form.name.trim();
  const own = Object.values(form.own).some((v) => v !== "none");
  return [
    { id: "check", label: "Check the choices" },
    { id: "add", label: "Add the person" },
    ...(own ? [{ id: "access", label: "Give access to shared folders" }] : []),
    { id: "apply", label: "Save and finish" },
    { id: "verify", label: `Check that ${name} is ready` },
  ];
}

/** The end: what they can open and how to reach the first one from Windows. */
export function addDone(form: PersonForm) {
  const d = addAccess(form).filter((x) => x.level === "rw" || x.level === "ro");
  const first = FOLDERS.find((f) =>
    d.some((x) => x.folder === f.name && f.smb),
  );
  return {
    folders: wordsList(d.map((x) => x.folder)),
    address: first ? `\\\\${HOST}\\${first.name}` : null,
  };
}
