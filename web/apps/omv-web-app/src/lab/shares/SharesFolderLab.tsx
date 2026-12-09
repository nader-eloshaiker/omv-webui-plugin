// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: a shared folder's page, redesigned (docs/design/redesign-shares.md 3). The answer in the
// header with the reach picture beside it and the addresses to copy; "What to do now" when the path is
// broken; Who can open it (the add form's three cards and the people picker); Windows and Mac and
// Linux as settings rows; Copies and Details; and, after a rule, Remove or delete. Every change on the
// page is counted by one save bar. Development only (UI-11): every button only changes this page's
// state, shows a note or opens its confirmation; nothing is read or written (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ConfirmDialog,
  CopyButton,
  DeletePicture,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Icon,
  Identifier,
  Page,
  PageHeader,
  PageSection,
  panelClass,
  PeoplePicker,
  type PeoplePickerRow,
  ReachPicture,
  SegmentedChoice,
  StatusIcon,
  TypeToConfirmDialog,
} from "@atrium-ui/react-ui-components";
import { CircleAlert, Trash2, TriangleAlert, Unlink } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import {
  NowNotice,
  NowStep,
  NowSteps,
} from "../../components/molecules/NowNotice.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { Cut, Line, Node } from "../forms/LineageStrip.tsx";
import { type Access, ACCESS_OPTIONS } from "../forms/model.ts";
import { ChoiceCards, SettingRow } from "../forms/parts.tsx";
import {
  type FolderBreak,
  initials,
  reachProps,
  type WayState,
} from "./reach.ts";

type Note = (text: string) => void;

// ---- The NAS this prototype stands on ---------------------------------------------------------

const HOST = "nas";
const HOME_RANGE = "192.0.2.0/24";

interface Person {
  name: string;
  line: string;
}
const PEOPLE: readonly Person[] = [
  { name: "alex", line: "Alex at home" },
  { name: "sam", line: "Sam, the laptop in the study" },
  { name: "robin", line: "" },
  { name: "jo", line: "Jo, visiting" },
  { name: "kim", line: "" },
  { name: "lee", line: "Lee at work" },
];
const GROUPS = [{ name: "family", members: ["alex", "sam", "robin"] }];

type Reach = "home" | "one" | "any";
interface NfsEntry {
  id: string;
  reach: Reach;
  who: string;
  rw: boolean;
}

interface Settings {
  access: Record<string, Access>;
  smb: boolean;
  browse: boolean;
  readOnly: boolean;
  guest: boolean;
  nfs: readonly NfsEntry[];
}

interface Fixture {
  folder: string;
  storage: { name: string; type: string; free: string | null };
  description: string;
  path: string;
  saved: Settings;
  /** Changes already made in the page when it opens (the save bar states). */
  edited?: Partial<Settings>;
  /** The Windows and Mac service as the NAS has it. */
  service: "on" | "nasOff" | "notRunning";
  broken?: FolderBreak;
  pending?: "nfs";
  dialog?: "remove" | "delete";
}

const none = (): Record<string, Access> =>
  Object.fromEntries(
    [...GROUPS.map((g) => g.name), ...PEOPLE.map((p) => p.name)].map((n) => [
      n,
      "none" as Access,
    ]),
  );
const access = (given: Record<string, Access>) => ({ ...none(), ...given });

const DATA = { name: "Data drive", type: "EXT4", free: "1.4 TiB" };
const PHOTOS_SAVED: Settings = {
  access: access({ alex: "rw", robin: "rw", sam: "ro" }),
  smb: true,
  browse: true,
  readOnly: false,
  guest: false,
  nfs: [{ id: "n1", reach: "home", who: HOME_RANGE, rw: false }],
};
const BACKUPS_SAVED: Settings = {
  access: none(),
  smb: false,
  browse: true,
  readOnly: false,
  guest: false,
  nfs: [],
};
const photos = (over: Partial<Fixture> = {}): Fixture => ({
  folder: "Photos",
  storage: DATA,
  description: "Family pictures",
  path: "Photos/",
  saved: PHOTOS_SAVED,
  service: "on",
  ...over,
});
const backups = (over: Partial<Fixture> = {}): Fixture => ({
  folder: "Backups",
  storage: DATA,
  description: "",
  path: "Backups/",
  saved: BACKUPS_SAVED,
  service: "on",
  ...over,
});

const FIXTURES: Record<string, Fixture> = {
  shared: photos(),
  "not-shared": backups(),
  "not-mounted": {
    folder: "Films",
    storage: { name: "Media drive", type: "EXT4", free: null },
    description: "Films for the living room",
    path: "Films/",
    saved: {
      ...PHOTOS_SAVED,
      access: access({ alex: "rw", sam: "rw", robin: "rw" }),
      nfs: [],
    },
    service: "on",
    broken: "notMounted",
  },
  "nas-off": photos({ service: "nasOff", saved: { ...PHOTOS_SAVED, nfs: [] } }),
  changes: photos({
    edited: {
      access: access({ alex: "rw", robin: "rw", sam: "rw", kim: "ro" }),
      browse: false,
    },
  }),
  refusal: backups({ edited: { smb: true } }),
  guests: {
    folder: "Public",
    storage: DATA,
    description: "For visitors",
    path: "Public/",
    saved: {
      ...BACKUPS_SAVED,
      access: access({ alex: "rw" }),
      smb: true,
      guest: true,
    },
    service: "on",
  },
  pending: photos({ pending: "nfs" }),
  remove: backups({ dialog: "remove" }),
  delete: backups({ dialog: "delete" }),
};

// ---- Words ------------------------------------------------------------------------------------

const listWords = (names: readonly string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1] ?? ""}`;

const RANK: Record<Access, number> = { none: 0, ro: 1, rw: 2 };

/** What each person may do in the end, their own row or a group's, whichever gives more (0.4). */
function effective(a: Record<string, Access>): Record<string, Access> {
  const out: Record<string, Access> = {};
  for (const p of PEOPLE) {
    let best: Access = a[p.name] ?? "none";
    for (const g of GROUPS) {
      const ga = a[g.name] ?? "none";
      if (g.members.includes(p.name) && RANK[ga] > RANK[best]) {
        best = ga;
      }
    }
    out[p.name] = best;
  }
  return out;
}

function whoWords(a: Record<string, Access>) {
  const eff = effective(a);
  const names = PEOPLE.map((p) => p.name).filter((n) => eff[n] !== "none");
  const change = names.filter((n) => eff[n] === "rw").length;
  const read = names.length - change;
  const line = [
    change > 0 ? `${String(change)} change` : "",
    read > 0 ? `${String(read)} ${read === 1 ? "reads" : "read"}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return { names, change, read, line };
}

const REACH_WORDS: Record<Reach, (who: string) => string> = {
  home: (who) => `Computers on ${who}`,
  one: (who) => `Only the computer at ${who}`,
  any: () => "Any computer",
};

type Preset = "everyone" | "readSome" | "chosen";

function presetOf(a: Record<string, Access>): Preset {
  const own = PEOPLE.map((p) => a[p.name] ?? "none");
  if (own.every((v) => v === "rw")) {
    return "everyone";
  }
  if (own.every((v) => v !== "none") && own.some((v) => v === "rw")) {
    return "readSome";
  }
  return "chosen";
}

// ---- What changed -----------------------------------------------------------------------------

function changes(saved: Settings, now: Settings) {
  const people = Object.keys(now.access).filter(
    (k) => now.access[k] !== saved.access[k],
  );
  const smb: string[] = [];
  if (now.smb !== saved.smb) {
    smb.push(now.smb ? "turned on" : "turned off");
  }
  if (now.smb && now.browse !== saved.browse) {
    smb.push(
      now.browse
        ? "shown in the network list"
        : "not shown in the network list",
    );
  }
  if (now.smb && now.readOnly !== saved.readOnly) {
    smb.push(now.readOnly ? "read only" : "not read only");
  }
  if (now.smb && now.guest !== saved.guest) {
    smb.push(now.guest ? "guests let in" : "guests kept out");
  }
  const nfs = JSON.stringify(now.nfs) === JSON.stringify(saved.nfs) ? 0 : 1;
  const count = people.length + smb.length + nfs;
  const parts = [
    people.length > 0 ? `access for ${listWords(people)}` : "",
    smb.length > 0 ? `Windows and Mac sharing ${listWords(smb)}` : "",
    nfs > 0 ? "Linux computers" : "",
  ].filter(Boolean);
  return { count, words: parts.join("; "), people };
}

// ---- The page ---------------------------------------------------------------------------------

export function SharesFolderLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const f = FIXTURES[state] ?? (FIXTURES.shared as Fixture);
  const [saved, setSaved] = useState<Settings>(f.saved);
  const [now, setNow] = useState<Settings>({ ...f.saved, ...f.edited });
  const [pending, setPending] = useState<readonly string[]>(
    f.pending ? [f.pending] : [],
  );
  const [refused, setRefused] = useState(false);
  const [dialog, setDialog] = useState<"remove" | "delete" | null>(
    f.dialog ?? null,
  );
  const set = (patch: Partial<Settings>) => {
    setNow((n) => ({ ...n, ...patch }));
    setRefused(false);
  };
  const diff = changes(saved, now);
  const nobodyNow =
    now.smb && !now.guest && whoWords(now.access).names.length === 0;
  const refusal = nobodyNow && (refused || state === "refusal");

  const save = () => {
    if (nobodyNow) {
      setRefused(true);
      return;
    }
    const marks: string[] = [];
    if (diff.people.length > 0) {
      marks.push("who");
    }
    if (
      now.smb !== saved.smb ||
      now.browse !== saved.browse ||
      now.readOnly !== saved.readOnly ||
      now.guest !== saved.guest
    ) {
      marks.push("smb");
    }
    if (JSON.stringify(now.nfs) !== JSON.stringify(saved.nfs)) {
      marks.push("nfs");
    }
    setSaved(now);
    setPending((p) => [...new Set([...p, ...marks])]);
    onNote(
      `${f.folder} saved. Apply the changes to reach your computers. The page would write ${listWords(
        [
          marks.includes("who") ? "access" : "",
          marks.includes("smb") ? "the Windows and Mac share" : "",
          marks.includes("nfs") ? "the Linux entries" : "",
        ].filter(Boolean),
      )}, in that order`,
    );
  };

  const smbWay: WayState = !saved.smb
    ? "off"
    : f.service === "nasOff"
      ? "nasOff"
      : f.service === "notRunning"
        ? "notRunning"
        : pending.includes("smb")
          ? "pending"
          : "on";
  const nfsWay: WayState =
    saved.nfs.length === 0 ? "off" : pending.includes("nfs") ? "pending" : "on";
  const who = whoWords(saved.access);

  return (
    <Page className="max-w-5xl">
      <PageHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#shares"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens Shared folders.");
              }}
            >
              Shared folders
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        title={
          <h1
            className="text-title text-foreground"
            aria-label={`Shared folder ${f.folder}`}
          >
            {f.folder}
          </h1>
        }
        subtitle={`On ${f.storage.name} (${f.storage.type})${
          f.storage.free === null ? "" : `, ${f.storage.free} free`
        }.${f.description ? ` ${f.description}.` : ""}`}
        aside={
          <div
            className={panelClass({ ground: "plate", className: "lzs-plate" })}
          >
            <ReachPicture
              {...reachProps({
                storage: { name: f.storage.name, free: f.storage.free },
                folder: f.folder,
                smb: smbWay,
                nfs: nfsWay,
                nfsWho: saved.nfs[0]?.who,
                people: who.names,
                peopleLine: who.line,
                guest: saved.smb && saved.guest,
                broken: f.broken ?? null,
                accessPending: pending.includes("who"),
              })}
            />
          </div>
        }
      >
        <Answer
          f={f}
          saved={saved}
          smbWay={smbWay}
          pending={pending.length > 0}
        />
        {(smbWay === "on" || smbWay === "pending") && !f.broken ? (
          <Addresses folder={f.folder} />
        ) : null}
        <p className="lzp-read">
          Read at 08:57 PM.{" "}
          <button
            type="button"
            className={routerLinkClass}
            onClick={() => {
              onNote("Reads the folder again.");
            }}
          >
            Refresh
          </button>
        </p>
        <nav aria-label="On this page">
          <ul className="lzp-jump">
            {[
              ["who", "Who can open it"],
              ["smb", "Windows and Mac"],
              ["nfs", "Linux"],
              ["details", "Details"],
              ["gone", "Remove or delete"],
            ].map(([id, label]) => (
              <li key={id}>
                <a href={`#sf-${id ?? ""}`} className={routerLinkClass}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      {f.broken ? <NotMounted f={f} onNote={onNote} /> : null}

      <Who
        f={f}
        saved={saved}
        now={now}
        set={set}
        flagged={refusal}
        pending={pending.includes("who")}
      />
      <WindowsMac f={f} now={now} set={set} pending={pending.includes("smb")} />
      <Linux
        now={now}
        set={set}
        pending={pending.includes("nfs")}
        onNote={onNote}
      />
      <Details f={f} onNote={onNote} />
      <Gone
        f={f}
        saved={saved}
        onRemove={() => {
          setDialog("remove");
        }}
        onDelete={() => {
          setDialog("delete");
        }}
      />

      {diff.count > 0 || refusal ? (
        <div
          className="lzs-savebar"
          role="region"
          aria-label="Changes not saved"
          data-refused={refusal || undefined}
        >
          <div className="lzs-savebar-words" aria-live="polite">
            {refusal ? (
              <p className="lzs-flag">
                <CircleAlert aria-hidden="true" className="size-4" />
                Choose who can open {f.folder} first. It is shared with Windows
                and Mac computers, so at least one person or group needs access.
              </p>
            ) : (
              <>
                <span className="lzs-savebar-count">
                  {diff.count} {diff.count === 1 ? "change" : "changes"} not
                  saved
                </span>
                <span className="lzs-savebar-what">{diff.words}.</span>
              </>
            )}
          </div>
          <div className="lzs-savebar-buttons">
            <Button
              variant="neutral"
              onClick={() => {
                setNow(saved);
                setRefused(false);
              }}
            >
              Discard
            </Button>
            <Button variant="primary" onClick={save}>
              {diff.count === 1
                ? "Save the change"
                : `Save ${String(diff.count)} changes`}
            </Button>
          </div>
        </div>
      ) : null}

      <RemoveDialog
        f={f}
        open={dialog === "remove"}
        onOpenChange={(open) => {
          setDialog(open ? "remove" : null);
        }}
        onNote={onNote}
      />
      <DeleteDialog
        f={f}
        open={dialog === "delete"}
        onOpenChange={(open) => {
          setDialog(open ? "delete" : null);
        }}
        onRemoveInstead={() => {
          setDialog("remove");
        }}
        onNote={onNote}
      />
    </Page>
  );
}

// ---- The answer (3.1) -------------------------------------------------------------------------

function Answer({
  f,
  saved,
  smbWay,
  pending,
}: {
  f: Fixture;
  saved: Settings;
  smbWay: WayState;
  pending: boolean;
}) {
  const who = whoWords(saved.access);
  const nfs = saved.nfs[0];
  let status: "ok" | "warning" | "critical" | "unknown" = "ok";
  let word = "OK";
  let sentence: ReactNode;
  if (f.broken) {
    status = "critical";
    word = "Critical";
    sentence = (
      <>No computer can open it: its drive {f.storage.name} is not mounted.</>
    );
  } else if (smbWay === "notRunning") {
    status = "critical";
    word = "Critical";
    sentence =
      "Windows and Mac computers cannot open it: Windows and Mac sharing is not running.";
  } else if (smbWay === "nasOff") {
    status = "unknown";
    word = "Off";
    sentence =
      "It is set up for Windows and Mac computers, but sharing is off for the whole NAS.";
  } else if (saved.smb && saved.guest) {
    sentence = "Anyone on your network can open it, without a password.";
  } else if (saved.smb && who.names.length === 0) {
    status = "warning";
    word = "Warning";
    sentence = "It is shared, but nobody can open it yet.";
  } else if (saved.smb) {
    const may =
      who.read === 0
        ? `${String(who.names.length)} ${who.names.length === 1 ? "person" : "people"} can read and change files.`
        : `${String(who.names.length)} people may: ${String(who.change)} can change files, ${String(who.read)} can read.`;
    sentence = (
      <>
        Windows and Mac computers can open it. {may}
        {nfs ? (
          <>
            {" "}
            Linux computers on <Identifier>{nfs.who}</Identifier> can too.
          </>
        ) : null}
      </>
    );
  } else if (nfs) {
    sentence = (
      <>
        Linux computers on <Identifier>{nfs.who}</Identifier> can open it.
      </>
    );
  } else {
    sentence = `Its files are kept on ${f.storage.name}, but no computer can open it yet.`;
  }
  return (
    <div role="status" className="lzp-answer-block">
      <p className="lzp-answer">
        <span className="lzp-answer-word" data-status={status}>
          <StatusIcon status={status} className="size-5" />
          {word}
          <span className="sr-only">.</span>
        </span>{" "}
        {sentence}
      </p>
      {pending ? (
        <p className="lzs-pending">
          Saved. Your changes reach computers when you apply them.
        </p>
      ) : null}
    </div>
  );
}

function Addresses({ folder }: { folder: string }) {
  const items = [
    ["From Windows", `\\\\${HOST}\\${folder}`],
    ["From a Mac", `smb://${HOST}/${folder}`],
  ] as const;
  return (
    <div className="lzs-addresses">
      {items.map(([where, address]) => (
        <span key={where} className="lzs-address">
          <span className="lzs-address-where">{where}</span>
          <code>{address}</code>
          <CopyButton
            text={address}
            label={`Copy the address ${where.toLowerCase()}`}
            copiedLabel="Copied"
            selectedLabel="Selected. Press Ctrl+C to copy."
            size="icon-sm"
          />
        </span>
      ))}
    </div>
  );
}

// ---- What to do now (3.2) ---------------------------------------------------------------------

function NotMounted({ f, onNote }: { f: Fixture; onNote: Note }) {
  return (
    <NowNotice tone="critical" heading="Its drive is not mounted">
      <p className="lzp-prose">
        {f.folder} is kept on {f.storage.name}, and {f.storage.name} is not
        mounted, so no computer can open the folder. Its files are not lost.
      </p>
      <NowSteps>
        <NowStep number={1}>
          Check that the disk that holds {f.storage.name} is connected and
          turned on.
        </NowStep>
        <NowStep
          number={2}
          action={
            <Button
              variant="primary"
              onClick={() => {
                onNote(`Opens ${f.storage.name}.`);
              }}
            >
              Open {f.storage.name}
            </Button>
          }
        >
          Mount it on its page. {f.folder} can be opened again as soon as it is.
        </NowStep>
      </NowSteps>
    </NowNotice>
  );
}

// ---- Who can open it (3.3) --------------------------------------------------------------------

function PendingMark() {
  return <span className="lzs-pending lzs-heading-mark">Not applied yet</span>;
}

function Who({
  f,
  saved,
  now,
  set,
  flagged,
  pending,
}: {
  f: Fixture;
  saved: Settings;
  now: Settings;
  set: (patch: Partial<Settings>) => void;
  flagged: boolean;
  pending: boolean;
}) {
  const eff = effective(now.access);
  const rows: PeoplePickerRow<Access>[] = [
    ...GROUPS.map((g) => ({
      id: g.name,
      mark: { icon: "group" as const },
      name: g.name,
      line: `${g.name}: ${listWords(g.members)}`,
      value: now.access[g.name] ?? "none",
      initialValue: saved.access[g.name] ?? "none",
    })),
    ...PEOPLE.map((p) => {
      const own = now.access[p.name] ?? "none";
      const through = eff[p.name] ?? "none";
      const group = GROUPS.find((g) => g.members.includes(p.name));
      return {
        id: p.name,
        mark: { initials: initials(p.name) },
        name: p.name,
        line:
          RANK[through] > RANK[own] && group
            ? `Also gets ${through === "rw" ? "Read and change" : "Read only"} through ${group.name}`
            : p.line,
        value: own,
        initialValue: saved.access[p.name] ?? "none",
      };
    }),
  ];
  const count = whoWords(now.access).names.length;
  return (
    <PageSection
      id="sf-who"
      heading={<>Who can open it{pending ? <PendingMark /> : null}</>}
    >
      <div className="lzs-who" data-flagged={flagged || undefined}>
        {flagged ? (
          <p className="lzs-flag">
            <CircleAlert aria-hidden="true" className="size-4" />
            Choose who can open {f.folder}.
          </p>
        ) : null}
        <ChoiceCards<Preset>
          label="Who can open it"
          name="who"
          value={presetOf(now.access)}
          onChange={(preset) => {
            const next = { ...now.access };
            for (const p of PEOPLE) {
              if (preset === "everyone") {
                next[p.name] = "rw";
              } else if (preset === "readSome") {
                next[p.name] = next[p.name] === "rw" ? "rw" : "ro";
              }
            }
            set({ access: next });
          }}
          options={[
            {
              value: "everyone",
              title: "Everyone here can read and change files",
              line: `That is all ${String(PEOPLE.length)} people who use this NAS.`,
            },
            {
              value: "readSome",
              title: "Everyone can read; some can change",
              line: "You choose who may change or delete files.",
            },
            {
              value: "chosen",
              title: "Only the people I choose",
              line: "Nobody else can open it.",
            },
          ]}
        />
        <div className="lf-picker">
          <p className="lf-picker-head">
            People and groups
            <span className="lf-picker-count">
              {count} of {PEOPLE.length} people can open it
            </span>
          </p>
          <PeoplePicker<Access>
            aria-label="People and groups"
            options={ACCESS_OPTIONS}
            accessValues={["rw", "ro"]}
            rows={rows}
            invalid={flagged}
            rowLabel={(name) => `Access for ${name}`}
            changedLabel="Changed"
            onChange={(key, value) => {
              set({ access: { ...now.access, [key]: value } });
            }}
          />
        </div>
        {now.smb && now.guest ? (
          <p className="lzs-warn-line">
            <TriangleAlert aria-hidden="true" className="size-4" />
            Guest access is on, so anyone on your network can open it. No access
            does not keep anyone out.
          </p>
        ) : null}
        <div>
          <Button variant="neutral" size="sm">
            Show as a table
          </Button>
        </div>
        <Disclosure>
          <DisclosureTrigger>
            Why can someone still not open it?
          </DisclosureTrigger>
          <DisclosurePanel>
            <p className="lzp-prose lzp-muted">
              Access here decides who is let in from another computer. The
              folder’s file permissions on the NAS can also stop people. Folders
              made in this interface let in everyone given access here.{" "}
              <ExternalLink
                href="/#/storage/shared-folders"
                newTabLabel="(opens in a new tab)"
              >
                File permissions in the classic interface
              </ExternalLink>
            </p>
          </DisclosurePanel>
        </Disclosure>
      </div>
    </PageSection>
  );
}

// ---- Windows and Mac (3.4) --------------------------------------------------------------------

function WindowsMac({
  f,
  now,
  set,
  pending,
}: {
  f: Fixture;
  now: Settings;
  set: (patch: Partial<Settings>) => void;
  pending: boolean;
}) {
  const off = f.service === "nasOff";
  return (
    <PageSection
      id="sf-smb"
      heading={<>Windows and Mac{pending ? <PendingMark /> : null}</>}
    >
      <div className="lzs-settings">
        <SettingRow
          label="Share with Windows and Mac computers"
          hint={
            off
              ? "Windows and Mac sharing is off for the whole NAS. Saving turns it on."
              : "It opens in File Explorer and Finder."
          }
          checked={now.smb}
          onChange={(smb) => {
            set({ smb });
          }}
          {...(!now.smb && f.saved.smb
            ? {
                warn: `Stops sharing ${f.folder} with Windows and Mac computers when you save and apply. The files stay.`,
              }
            : {})}
        />
        {now.smb ? (
          <div className="lzs-subsettings">
            <SettingRow
              label="Show it in the network list"
              hint="Computers on your network see it when they browse the NAS. When this is off, it can still be opened by typing its address."
              checked={now.browse}
              onChange={(browse) => {
                set({ browse });
              }}
            />
            <SettingRow
              label="Read only for everyone"
              hint="Nobody can change files through this share, even people with Read and change."
              checked={now.readOnly}
              onChange={(readOnly) => {
                set({ readOnly });
              }}
            />
            <SettingRow
              label="Let in anyone on your network, without a password"
              hint="Use this only for files you would show to any visitor."
              checked={now.guest}
              onChange={(guest) => {
                set({ guest });
              }}
              {...(now.guest
                ? {
                    warn: `Anyone on your network can open ${f.folder} without a password. Folders made in this interface let in only the people given access, so guests may see it but not open it.`,
                  }
                : {})}
            />
          </div>
        ) : null}
      </div>
    </PageSection>
  );
}

// ---- Linux and media players (3.5) ------------------------------------------------------------

function ReachGlyph({ reach }: { reach: Reach }) {
  const screen = (x: number, o = 1) => (
    <g key={x} opacity={o}>
      <rect x={x} y={6} width={9} height={7} rx={1.5} />
      <path d={`M ${x + 2.5} 16 H ${x + 6.5}`} />
    </g>
  );
  return (
    <svg
      viewBox="0 0 44 22"
      width={44}
      height={22}
      className="lzs-nfs-glyph"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
    >
      {reach === "one" ? screen(17) : null}
      {reach === "home" ? (
        <>
          <path d="M 4 3 V 19 M 4 3 H 7 M 4 19 H 7 M 40 3 V 19 M 40 3 H 37 M 40 19 H 37" />
          {screen(8)}
          {screen(17.5)}
          {screen(27)}
        </>
      ) : null}
      {reach === "any" ? (
        <>
          {screen(2, 1)}
          {screen(12, 0.8)}
          {screen(22, 0.55)}
          {screen(32, 0.3)}
        </>
      ) : null}
    </svg>
  );
}

function Linux({
  now,
  set,
  pending,
  onNote,
}: {
  now: Settings;
  set: (patch: Partial<Settings>) => void;
  pending: boolean;
  onNote: Note;
}) {
  const [asking, setAsking] = useState(false);
  const [reach, setReach] = useState<Reach>("home");
  const on = now.nfs.length > 0 || asking;
  return (
    <PageSection
      id="sf-nfs"
      heading={<>Linux and media players{pending ? <PendingMark /> : null}</>}
    >
      <div className="lzs-section-body">
        <div className="lzs-settings">
          <SettingRow
            label="Share with Linux computers and media players"
            hint="Kodi and similar boxes use it too. It is called NFS."
            checked={on}
            onChange={(next) => {
              if (next) {
                setAsking(true);
                set({
                  nfs: [{ id: "new", reach, who: HOME_RANGE, rw: false }],
                });
              } else {
                setAsking(false);
                set({ nfs: [] });
              }
            }}
          />
        </div>
        {asking ? (
          <div className="lzs-who">
            <p className="lf-picker-head">Which computers?</p>
            <ChoiceCards<Reach>
              label="Which computers can open it"
              name="nfs-reach"
              value={reach}
              onChange={(r) => {
                setReach(r);
                set({
                  nfs: [
                    {
                      id: "new",
                      reach: r,
                      who: r === "home" ? HOME_RANGE : "192.0.2.10",
                      rw: false,
                    },
                  ],
                });
              }}
              options={[
                {
                  value: "home",
                  title: "Computers on my home network",
                  line: `Every computer on ${HOME_RANGE}, the NAS’s own network.`,
                  recommended: true,
                },
                {
                  value: "one",
                  title: "One computer",
                  line: "Only the computer at the address you type.",
                },
                {
                  value: "any",
                  title: "Any computer",
                  line: "Anyone who can reach the NAS.",
                  warn: "Computers outside your home can open it too, if they reach the NAS.",
                },
              ]}
            />
          </div>
        ) : now.nfs.length > 0 ? (
          <div className="lzs-gone-rows">
            {now.nfs.map((entry) => (
              <div key={entry.id} className="lzs-nfs-row">
                <ReachGlyph reach={entry.reach} />
                <span className="lzs-nfs-words">
                  <span className="font-medium">
                    {REACH_WORDS[entry.reach](entry.who)}
                  </span>
                  <span className="lzp-small lzp-muted">
                    They open it at{" "}
                    <Identifier>{`${HOST}:/export/Photos`}</Identifier>
                  </span>
                </span>
                <span className="lzs-nfs-controls">
                  <SegmentedChoice
                    size="sm"
                    aria-label={`What ${REACH_WORDS[entry.reach](entry.who)} may do`}
                    options={[
                      { value: "rw", label: "Read and change" },
                      { value: "ro", label: "Read only" },
                    ]}
                    value={entry.rw ? "rw" : "ro"}
                    onValueChange={(v) => {
                      set({
                        nfs: now.nfs.map((n) =>
                          n.id === entry.id ? { ...n, rw: v === "rw" } : n,
                        ),
                      });
                    }}
                  />
                  <Button
                    variant="neutral"
                    size="sm"
                    onClick={() => {
                      set({ nfs: now.nfs.filter((n) => n.id !== entry.id) });
                    }}
                  >
                    Remove
                  </Button>
                </span>
              </div>
            ))}
            <div className="lzs-nfs-more">
              <Button
                variant="neutral"
                size="sm"
                onClick={() => {
                  onNote("Asks which other computers may open it.");
                }}
              >
                Let in more computers…
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </PageSection>
  );
}

// ---- Copies and details (3.6) -----------------------------------------------------------------

function Details({ f, onNote }: { f: Fixture; onNote: Note }) {
  const full = `/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000008/${f.path}`;
  return (
    <>
      <PageSection id="sf-copies" heading="Copies">
        <p className="lzp-prose flex items-center gap-2">
          <Icon name="copy-job" className="size-5 text-muted-foreground" />
          <button
            type="button"
            className={routerLinkClass}
            onClick={() => {
              onNote("Opens Keep a copy of this folder.");
            }}
          >
            Keep a copy of this folder…
          </button>{" "}
          <span className="lzp-muted">
            Copies it to another drive or NAS on a schedule.
          </span>
        </p>
      </PageSection>
      <PageSection id="sf-details" heading="Details">
        <FactList>
          <FactListItem>
            <FactListLabel>Kept on</FactListLabel>
            <FactListValue>
              <button
                type="button"
                className={routerLinkClass}
                onClick={() => {
                  onNote(`Opens ${f.storage.name}.`);
                }}
              >
                {f.storage.name}
              </button>{" "}
              <span className="lzp-muted">
                {f.storage.type}
                {f.storage.free === null ? "" : `, ${f.storage.free} free`}
              </span>
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>Folder on the drive</FactListLabel>
            <FactListValue>
              <Identifier>{f.path}</Identifier>
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>Full path on the NAS</FactListLabel>
            <FactListValue className="flex flex-wrap items-center gap-2">
              <Identifier className="[overflow-wrap:anywhere]">
                {full}
              </Identifier>
              <CopyButton
                text={full}
                label="Copy the full path"
                copiedLabel="Copied"
                selectedLabel="Selected. Press Ctrl+C to copy."
                size="icon-sm"
              />
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>Description</FactListLabel>
            <FactListValue className="flex flex-wrap items-center gap-3">
              {f.description || <span className="lzp-muted">None</span>}
              <Button
                variant="neutral"
                size="sm"
                onClick={() => {
                  onNote(
                    "Turns the description into a field; the save bar counts it.",
                  );
                }}
              >
                Edit
              </Button>
            </FactListValue>
          </FactListItem>
        </FactList>
        <Disclosure>
          <DisclosureTrigger>Why can't I rename it?</DisclosureTrigger>
          <DisclosurePanel>
            <p className="lzp-prose lzp-muted">
              Computers and settings find the folder by its name. To use another
              name, add a shared folder with that name for the same folder on
              the drive, then remove this one and keep its files.
            </p>
          </DisclosurePanel>
        </Disclosure>
      </PageSection>
    </>
  );
}

// ---- Remove or delete (3.8) -------------------------------------------------------------------

function Gone({
  f,
  saved,
  onRemove,
  onDelete,
}: {
  f: Fixture;
  saved: Settings;
  onRemove: () => void;
  onDelete: () => void;
}) {
  const blocked = saved.smb
    ? "It is shared with Windows and Mac computers. Turn off sharing with Windows and Mac above, save and apply."
    : null;
  const deleteBlocked = f.broken
    ? `Its drive ${f.storage.name} is not mounted.`
    : blocked;
  return (
    <PageSection id="sf-gone" heading="Remove or delete">
      <div className="lzs-section-body">
        <div className="lzs-gone-rows">
          <GoneRow
            icon={<Unlink aria-hidden="true" className="size-5" />}
            title="Remove, keep the files"
            line={`The files stay on ${f.storage.name}. Only this NAS’s setting goes.`}
            blocked={blocked}
            button="Remove…"
            onPress={onRemove}
          />
          <GoneRow
            warn
            icon={<Trash2 aria-hidden="true" className="size-5" />}
            title="Delete with its files"
            line={`Every file in ${f.folder} is deleted from ${f.storage.name}. This cannot be undone.`}
            blocked={deleteBlocked}
            button="Delete…"
            onPress={onDelete}
          />
        </div>
      </div>
    </PageSection>
  );
}

function GoneRow({
  icon,
  title,
  line,
  blocked,
  button,
  onPress,
  warn,
}: {
  icon: ReactNode;
  title: string;
  line: string;
  blocked: string | null;
  button: string;
  onPress: () => void;
  warn?: boolean;
}) {
  const whyId = useId();
  return (
    <div className="lzs-gone-row" data-warn={warn || undefined}>
      <span className="lzs-gone-icon">{icon}</span>
      <span>
        <span className="lzs-gone-title">{title}</span>
        <p className="lzs-gone-line">{line}</p>
        {blocked ? (
          <p id={whyId} className="lzs-blocked">
            {blocked}
          </p>
        ) : null}
      </span>
      <Button
        variant="neutral"
        aria-disabled={blocked ? true : undefined}
        aria-describedby={blocked ? whyId : undefined}
        onClick={() => {
          if (!blocked) {
            onPress();
          }
        }}
      >
        {button}
      </Button>
    </div>
  );
}

/** Remove keeps the files: the folder stays on its storage, the way to it is cut. */
function KeptPicture({ f }: { f: Fixture }) {
  return (
    <svg
      viewBox="0 0 330 120"
      className="lf-picture sh-reach lzs-kept"
      aria-hidden="true"
    >
      <Line d="M 72 52 H 128" on />
      <Line d="M 196 52 H 262" on={false} />
      <Node x={40} y={52} w={64} h={52} icon="file-system" state="on" />
      <text className="lf-pic-label" x={40} y={96}>
        {f.storage.name}
      </text>
      <Node x={162} y={52} w={68} h={56} icon="shared-folder" state="on" />
      <text className="lf-pic-label" x={162} y={98}>
        Its files
      </text>
      <text className="lf-pic-fact" x={162} y={111}>
        stay here
      </text>
      <Node x={290} y={52} w={52} h={40} icon="smb" state="off" />
      <text className="lf-pic-fact" x={290} y={90}>
        Computers
      </text>
      <Cut
        at={{ x: 229, y: 52 }}
        tone="muted"
        words={["Not reached", "through it"]}
        place="above"
      />
    </svg>
  );
}

function RemoveDialog({
  f,
  open,
  onOpenChange,
  onNote,
}: {
  f: Fixture;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNote: Note;
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      title={`Remove the shared folder ${f.folder}?`}
      description={
        <>
          The files stay on {f.storage.name}. Nobody can reach them from other
          computers through {f.folder} any more. Who could use it is forgotten.
        </>
      }
      confirmLabel="Remove shared folder"
      cancelLabel="Cancel"
      onConfirm={() => {
        onOpenChange(false);
        onNote(`Removes ${f.folder} and keeps its files.`);
      }}
    >
      <div className="lzp-dialog-picture">
        <KeptPicture f={f} />
      </div>
      <p className="lzs-dialog-facts">
        Kept in <code>{`/srv/dev-disk-by-uuid-…/${f.path}`}</code>. To use these
        files again later, add a shared folder for the same folder.
      </p>
    </ConfirmDialog>
  );
}

function DeleteDialog({
  f,
  open,
  onOpenChange,
  onRemoveInstead,
  onNote,
}: {
  f: Fixture;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemoveInstead: () => void;
  onNote: Note;
}) {
  return (
    <TypeToConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      title={`Delete ${f.folder} and all its files?`}
      description={
        <>
          Every file and folder in it is deleted from {f.storage.name}, at once.
          This cannot be undone, and this page cannot count how much that is.
        </>
      }
      confirmText={f.folder}
      prompt={`Type ${f.folder} to confirm.`}
      confirmLabel="Delete folder and files"
      cancelLabel="Cancel"
      onConfirm={() => {
        onOpenChange(false);
        onNote(`Deletes ${f.folder} and every file in it.`);
      }}
    >
      <div className="lzp-dialog-picture">
        <DeletePicture
          item={f.folder}
          dependents={[]}
          caption={`${f.folder} and every file in it are deleted. Nothing else uses it.`}
        />
      </div>
      <p className="lzs-dialog-facts">
        On {f.storage.name} ({f.storage.type}), the folder <code>{f.path}</code>
        , at <code>{`/srv/dev-disk-by-uuid-…/${f.path}`}</code>.
      </p>
      <p className="lzs-dialog-facts">
        If the files matter, copy them somewhere else first.{" "}
        <button
          type="button"
          className={routerLinkClass}
          onClick={onRemoveInstead}
        >
          Remove and keep the files instead
        </button>
      </p>
    </TypeToConfirmDialog>
  );
}
