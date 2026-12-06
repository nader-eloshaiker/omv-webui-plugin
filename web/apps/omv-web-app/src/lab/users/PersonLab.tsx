// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: a person's page, redesigned (docs/design/redesign-users.md 3). The answer in the header
// with the access picture beside it on its plate; What to do now when they can open nothing; What
// alex can open (folders as rows), Groups (rows with a switch each), What alex may change (role cards
// and SSH), Password, Details and Delete. Every change on the page is counted by one save bar; a
// change of powers is confirmed first, and the last-access rule refuses the whole save. Development
// only (UI-11): every button only changes this page's state, shows a note or opens its dialog;
// nothing is read or written (UI-4), and no password is ever pre-filled (UI-6).
import {
  AccessPicture,
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ConfirmDialog,
  CopyButton,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Disclosure,
  DisclosurePanel,
  DisclosureTrigger,
  ExternalLink,
  FactList,
  FactListItem,
  FactListLabel,
  FactListValue,
  Field,
  FieldControl,
  FieldHint,
  FieldLabel,
  Identifier,
  NewPasswordFields,
  Page,
  PageHeader,
  PageSection,
  panelClass,
  PeoplePicker,
  type PeoplePickerRow,
  SwitchPicker,
  TypeToConfirmDialog,
} from "@omv-webui/react-ui-components";
import {
  CircleAlert,
  KeyRound,
  ShieldUser,
  SquareTerminal,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { type ReactNode, type RefObject, useId, useRef, useState } from "react";
import { NowNotice } from "../../components/molecules/NowNotice.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { Cut, Line, Node } from "../forms/LineageStrip.tsx";
import { ChoiceCards, SettingRow } from "../forms/parts.tsx";
import "../shares/shares.css";
import "../zfs/zfs-pages.css";
import "./people.css";
import {
  accessRoutes,
  decide,
  DRIVE,
  FOLDERS,
  groupGrant,
  groupOpensWords,
  GROUPS,
  initials,
  type LabPerson,
  type Level,
  LEVEL_OPTIONS,
  LEVEL_TITLE,
  listWords,
  NORMAL_LEVELS,
  openFolders,
  opensSentence,
  ownEntries,
  PEOPLE,
  personNamed,
  PRIVILEGES,
  SIGNED_IN,
  SYSTEM_GROUP_WORDS,
  warnedSystemGroups,
} from "./peopleData.ts";
import { ACCESS_WORDS } from "./peoplePictureWords.ts";

type Note = (text: string) => void;
type Role = "user" | "admin";
type DialogName = "powers" | "password" | "delete";

interface Settings {
  own: Readonly<Record<string, Level>>;
  groups: readonly string[];
  admin: boolean;
  ssh: boolean;
  description: string;
  email: string;
}

interface Fixture {
  person: LabPerson;
  edited?: Partial<Settings>;
  dialog?: DialogName;
  refused?: boolean;
}

const settingsOf = (p: LabPerson): Settings => ({
  own: ownEntries(p.name),
  groups: p.groups,
  admin: p.admin,
  ssh: p.ssh,
  description: p.description,
  email: p.email,
});

const alex = personNamed("alex");

const FIXTURES: Record<string, Fixture> = {
  opens: { person: alex },
  admin: { person: personNamed("lee") },
  nothing: { person: personNamed("kim") },
  you: { person: personNamed(SIGNED_IN) },
  changes: {
    person: alex,
    edited: {
      groups: ["family", "kids"],
      own: { ...ownEntries("alex"), Documents: "rw" },
      email: "alex@example.org",
    },
  },
  confirm: {
    person: alex,
    edited: { admin: true, own: { ...ownEntries("alex"), Documents: "rw" } },
    dialog: "powers",
  },
  refusal: {
    person: alex,
    edited: { own: { ...ownEntries("alex"), Films: "none" } },
    refused: true,
  },
  password: { person: alex, dialog: "password" },
  delete: { person: alex, dialog: "delete" },
};

// ---- What changed -----------------------------------------------------------------------------

const opens = (level: Level) => level === "rw" || level === "ro";

function changesOf(saved: Settings, now: Settings) {
  const folders = FOLDERS.map((f) => f.name).filter(
    (f) => (saved.own[f] ?? "none") !== (now.own[f] ?? "none"),
  );
  const joined = now.groups.filter((g) => !saved.groups.includes(g));
  const left = saved.groups.filter((g) => !now.groups.includes(g));
  const admin = saved.admin !== now.admin;
  const ssh = saved.ssh !== now.ssh;
  const description = saved.description !== now.description;
  const email = saved.email !== now.email;
  const parts = [
    folders.length > 0 ? `access to ${listWords(folders)}` : "",
    joined.length > 0 ? `joined ${listWords(joined)}` : "",
    left.length > 0 ? `left ${listWords(left)}` : "",
    admin
      ? now.admin
        ? "made an administrator"
        : "no longer an administrator"
      : "",
    ssh ? (now.ssh ? "may sign in over SSH" : "SSH sign-in taken away") : "",
    description ? "description" : "",
    email ? "email address" : "",
  ].filter(Boolean);
  const count =
    folders.length +
    joined.length +
    left.length +
    Number(admin) +
    Number(ssh) +
    Number(description) +
    Number(email);
  return {
    count,
    words: parts.join(", "),
    folders,
    powers: admin || ssh,
    admin,
    ssh,
    others: [
      folders.length > 0 ? `access to ${listWords(folders)}` : "",
      joined.length > 0 ? `joined ${listWords(joined)}` : "",
      left.length > 0 ? `left ${listWords(left)}` : "",
      description ? "the description" : "",
      email ? "the email address" : "",
    ].filter(Boolean),
  };
}

/** Whether anyone but `name` can open `folder` (users 0.10's last-access rule). */
function othersCanOpen(folder: string, name: string): boolean {
  return PEOPLE.some((p) => {
    if (p.name === name) {
      return false;
    }
    const own = PRIVILEGES[folder]?.people[p.name];
    if (own !== undefined) {
      return opens(own);
    }
    return groupGrant(folder, p.groups) !== null;
  });
}

/** Folders the save would leave with nobody, while shared over SMB with guest access off. */
function refusedFolders(name: string, saved: Settings, now: Settings) {
  const before = decide(saved.own, saved.groups);
  const after = decide(now.own, now.groups);
  return FOLDERS.filter((f) => {
    const b = before.find((x) => x.folder === f.name);
    const a = after.find((x) => x.folder === f.name);
    return (
      f.smb &&
      !f.guest &&
      b !== undefined &&
      a !== undefined &&
      opens(b.level) &&
      !opens(a.level) &&
      !othersCanOpen(f.name, name)
    );
  }).map((f) => f.name);
}

// ---- The page ---------------------------------------------------------------------------------

export function PersonLab({ state, onNote }: { state: string; onNote: Note }) {
  const f = FIXTURES[state] ?? (FIXTURES.opens as Fixture);
  const p = f.person;
  const name = p.name;
  const you = name === SIGNED_IN;
  const [saved, setSaved] = useState<Settings>(() => settingsOf(p));
  const [now, setNow] = useState<Settings>(() => ({
    ...settingsOf(p),
    ...f.edited,
  }));
  const [refused, setRefused] = useState(f.refused === true);
  const [dialog, setDialog] = useState<DialogName | null>(f.dialog ?? null);
  const [pending, setPending] = useState(false);
  const [savedNote, setSavedNote] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  const set = (patch: Partial<Settings>) => {
    setNow((n) => ({ ...n, ...patch }));
    setRefused(false);
    setSavedNote(false);
  };
  const diff = changesOf(saved, now);
  const refusing = refused ? refusedFolders(name, saved, now) : [];
  const decided = decide(saved.own, saved.groups);
  const nothing = openFolders(decided).all.length === 0;

  const commit = () => {
    setSaved(now);
    if (diff.folders.length > 0) {
      setPending(true);
    }
    setDialog(null);
    setSavedNote(true);
    onNote(
      `${name} saved. The page would write ${listWords(
        [
          diff.count - diff.folders.length > 0 ? "one setUser" : "",
          diff.folders.length > 0
            ? `setPrivileges for ${listWords(diff.folders)}`
            : "",
        ].filter(Boolean),
      )}, in that order`,
    );
  };
  const save = () => {
    if (refusedFolders(name, saved, now).length > 0) {
      setRefused(true);
      return;
    }
    if (diff.powers) {
      setDialog("powers");
      return;
    }
    commit();
  };

  const title = (
    <div className="lzp-title">
      <span className="pp-avatar-plate" aria-hidden="true">
        <span className="pp-avatar">{initials(name)}</span>
      </span>
      <h1 className="text-title text-foreground" aria-label={`Person ${name}`}>
        {name}
      </h1>
    </div>
  );

  const subtitle =
    saved.description || saved.email ? (
      <span className="pp-subtitle">
        {saved.description ? (
          <span dir="auto">{saved.description}.</span>
        ) : null}
        {saved.email ? (
          <span className="pp-email">
            <Identifier>{saved.email}</Identifier>
            <CopyButton
              text={saved.email}
              label={`Copy the email address of ${name}`}
              copiedLabel="Copied"
              selectedLabel="Selected. Press Ctrl+C to copy."
              size="icon-sm"
            />
          </span>
        ) : null}
      </span>
    ) : (
      "Person"
    );

  return (
    <Page className="max-w-5xl">
      <PageHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#users"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens Users.");
              }}
            >
              Users
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        title={title}
        subtitle={subtitle}
        aside={
          <div
            className={panelClass({ ground: "plate", className: "lzs-plate" })}
          >
            <AccessPicture
              person={{
                name,
                initials: initials(name),
                admin: now.admin,
                ssh: now.ssh,
                adminPending: now.admin !== saved.admin,
                sshPending: now.ssh !== saved.ssh,
              }}
              routes={accessRoutes(now, saved)}
              words={ACCESS_WORDS}
            />
          </div>
        }
      >
        {you ? (
          <p className="pp-you">
            This is the account you are signed in with.{" "}
            <button
              type="button"
              className={routerLinkClass}
              onClick={() => {
                onNote("Opens Your account.");
              }}
            >
              Your account
            </button>
          </p>
        ) : null}
        <Answer name={name} saved={saved} pending={pending} />
        <p className="lzp-read">
          Read at 08:57 PM.{" "}
          <button
            type="button"
            className={routerLinkClass}
            onClick={() => {
              onNote(
                diff.count > 0
                  ? "Asks first: you have changes that are not saved."
                  : "Reads the person again.",
              );
            }}
          >
            Refresh
          </button>
        </p>
        <nav aria-label="On this page">
          <ul className="lzp-jump">
            {[
              ["open", `What ${name} can open`],
              ["groups", "Groups"],
              ["powers", `What ${name} may change`],
              ["password", "Password"],
              ["details", "Details"],
              ["delete", "Delete"],
            ].map(([id, label]) => (
              <li key={id}>
                <a href={`#pp-${id ?? ""}`} className={routerLinkClass}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      {nothing && FOLDERS.length > 0 ? (
        <NowNotice
          tone="warning"
          heading={`${name} cannot open any shared folder yet`}
        >
          <p className="lzp-prose">
            Choose which shared folders {name} may open, below.
          </p>
          <div>
            <Button
              variant="primary"
              onClick={() => {
                pickerRef.current
                  ?.querySelector<HTMLElement>("[role=radio], button")
                  ?.focus();
              }}
            >
              Choose shared folders
            </Button>
          </div>
        </NowNotice>
      ) : null}
      {warnedSystemGroups(p).length > 0 ? <PowerNotice person={p} /> : null}

      <CanOpen
        name={name}
        saved={saved}
        now={now}
        set={set}
        refusing={refusing}
        pending={pending}
        pickerRef={pickerRef}
        onNote={onNote}
      />
      <Groups name={name} saved={saved} now={now} set={set} onNote={onNote} />
      <Powers
        name={name}
        you={you}
        person={p}
        saved={saved}
        now={now}
        set={set}
      />
      <Password
        name={name}
        you={you}
        onOpen={() => {
          setDialog("password");
        }}
        onNote={onNote}
      />
      <Details person={p} now={now} set={set} onNote={onNote} />
      <Delete
        name={name}
        you={you}
        onOpen={() => {
          setDialog("delete");
        }}
      />

      {diff.count > 0 || refusing.length > 0 ? (
        <div
          className="lzs-savebar"
          role="region"
          aria-label="Changes not saved"
          data-refused={refusing.length > 0 || undefined}
        >
          <div className="lzs-savebar-words" aria-live="polite">
            {refusing.length > 0 ? (
              <p className="lzs-flag">
                <CircleAlert aria-hidden="true" className="size-4" />
                {name} is the only one with access to {listWords(refusing)},
                which is shared with Windows and Mac computers. Give someone
                else access on its page, or stop sharing it, first. Nothing was
                saved.
              </p>
            ) : (
              <>
                <span className="lzs-savebar-count">
                  {diff.count} {diff.count === 1 ? "change" : "changes"} not
                  saved
                </span>
                <span className="lzs-savebar-what">
                  {diff.words.charAt(0).toUpperCase()}
                  {diff.words.slice(1)}.
                </span>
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
      ) : savedNote ? (
        <p className="pp-saved-note" role="status">
          Saved, and already in effect. The NAS also lists its email and SSH
          settings as not applied: applying them only refreshes the email
          addresses and SSH keys it knows.
        </p>
      ) : null}

      <PowersDialog
        name={name}
        open={dialog === "powers"}
        onOpenChange={(open) => {
          setDialog(open ? "powers" : null);
        }}
        saved={saved}
        now={now}
        others={diff.others}
        onConfirm={commit}
      />
      <PasswordDialog
        name={name}
        open={dialog === "password"}
        onOpenChange={(open) => {
          setDialog(open ? "password" : null);
        }}
        onNote={onNote}
      />
      <DeleteDialog
        person={p}
        saved={saved}
        open={dialog === "delete"}
        onOpenChange={(open) => {
          setDialog(open ? "delete" : null);
        }}
        onNote={onNote}
      />
    </Page>
  );
}

// ---- The answer (3.1) -------------------------------------------------------------------------

function Answer({
  name,
  saved,
  pending,
}: {
  name: string;
  saved: Settings;
  pending: boolean;
}) {
  const d = decide(saved.own, saved.groups);
  return (
    <div role="status" className="lzp-answer-block">
      <p className="lzp-answer">
        {opensSentence(name, d)}{" "}
        {saved.admin ? (
          <span className="pp-power">
            <ShieldUser aria-hidden="true" className="pp-power-glyph" />
            They are an administrator: they can change every setting on this
            NAS, and read and delete every file.
          </span>
        ) : (
          "They cannot change the NAS's settings."
        )}
        {saved.ssh ? (
          <>
            {" "}
            <span className="pp-power">
              <SquareTerminal aria-hidden="true" className="pp-power-glyph" />
              They may sign in over SSH.
            </span>
          </>
        ) : null}
      </p>
      {pending ? (
        <p className="lzs-pending">
          Access changes reach computers when you apply them.
        </p>
      ) : null}
    </div>
  );
}

function PowerNotice({ person }: { person: LabPerson }) {
  const groups = warnedSystemGroups(person);
  return (
    <NowNotice
      tone="warning"
      heading={`${person.name} has control over the NAS`}
    >
      <p className="lzp-prose">
        {person.name} is in {listWords(groups)}. Members of these groups can
        take control of the NAS, as an administrator can. If that is not meant,
        take {person.name} out of them in the classic interface.
      </p>
      <p>
        <ExternalLink
          href="/#/usermgmt/users"
          newTabLabel="(opens in a new tab)"
        >
          Users in the classic interface
        </ExternalLink>
      </p>
    </NowNotice>
  );
}

function PendingMark() {
  return <span className="lzs-pending lzs-heading-mark">Not applied yet</span>;
}

// ---- What alex can open (3.3) -----------------------------------------------------------------

function CanOpen({
  name,
  saved,
  now,
  set,
  refusing,
  pending,
  pickerRef,
  onNote,
}: {
  name: string;
  saved: Settings;
  now: Settings;
  set: (patch: Partial<Settings>) => void;
  refusing: readonly string[];
  pending: boolean;
  pickerRef: RefObject<HTMLDivElement | null>;
  onNote: Note;
}) {
  const rows: PeoplePickerRow<Level>[] = FOLDERS.map((folder) => {
    const own = now.own[folder.name] ?? "none";
    const grant = groupGrant(folder.name, now.groups);
    const flagged = refusing.includes(folder.name);
    let line: ReactNode = folder.description || `On ${DRIVE}`;
    if (grant && own === "blocked") {
      line = `Blocked: cannot open it, even through ${grant.group}.`;
    } else if (grant && own !== "none") {
      line = `${LEVEL_TITLE[grant.level]} through ${grant.group}, and their own choice wins`;
    } else if (grant) {
      line = `Also gets ${LEVEL_TITLE[grant.level]} through ${grant.group}`;
    }
    return {
      id: folder.name,
      mark: { icon: "shared-folder" },
      name: folder.name,
      // The folder's page (users 3.3); the lab says where it would go.
      render: (
        <button
          type="button"
          onClick={() => {
            onNote(`Opens the shared folder ${folder.name}.`);
          }}
        />
      ),
      line: (
        <>
          <span className="pp-row-line">{line}</span>
          {folder.smb && folder.guest ? (
            <span className="pp-row-warn">
              <TriangleAlert aria-hidden="true" className="size-4" />
              Anyone on your network can open it, without a password.
            </span>
          ) : null}
          {flagged ? (
            <span className="pp-row-flag">
              <CircleAlert aria-hidden="true" className="size-4" />
              {name} is the only one with access to {folder.name}, which is
              shared with Windows and Mac computers.
            </span>
          ) : null}
        </>
      ),
      value: own,
      initialValue: saved.own[folder.name] ?? "none",
      allowedValues:
        (saved.own[folder.name] ?? "none") === "blocked"
          ? [...NORMAL_LEVELS, "blocked"]
          : undefined,
    };
  });
  const count = openFolders(decide(now.own, now.groups)).all.length;
  return (
    <PageSection
      id="pp-open"
      heading={
        <>
          What {name} can open{pending ? <PendingMark /> : null}
        </>
      }
    >
      <div className="lzs-who" ref={pickerRef}>
        <p className="lzp-prose lzp-muted">
          Choose which shared folders {name} may open from other computers. The
          same choices are on each shared folder's page.
        </p>
        <div className="lf-picker">
          <p className="lf-picker-head">
            Shared folders
            <span className="lf-picker-count">
              {count} of {FOLDERS.length} can be opened
            </span>
          </p>
          <PeoplePicker<Level>
            aria-label="Shared folders"
            options={LEVEL_OPTIONS}
            normalValues={NORMAL_LEVELS}
            keyValues={NORMAL_LEVELS}
            accessValues={["rw", "ro"]}
            rows={rows}
            invalid={refusing.length > 0}
            rowLabel={(folder) => `${name}'s access to ${folder}`}
            changedLabel="Changed"
            onChange={(folder, value) => {
              set({ own: { ...now.own, [folder]: value } });
            }}
          />
        </div>
        <div>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              onNote(
                "Switches to the access table, with search and Set all shown to.",
              );
            }}
          >
            Show as a table
          </Button>
        </div>
        <Disclosure>
          <DisclosureTrigger>
            Why can {name} still not open a folder?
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

// ---- Groups (3.4) -----------------------------------------------------------------------------

function Groups({
  name,
  saved,
  now,
  set,
  onNote,
}: {
  name: string;
  saved: Settings;
  now: Settings;
  set: (patch: Partial<Settings>) => void;
  onNote: Note;
}) {
  return (
    <PageSection id="pp-groups" heading="Groups">
      <div className="lzs-who">
        <p className="lzp-prose lzp-muted">
          A group is a set of people. Access given to a group applies to
          everyone in it. Groups give no other powers on the NAS.
        </p>
        <SwitchPicker
          aria-label={`Groups ${name} is in`}
          switchLabel={(group) => `In ${group}`}
          changedLabel="Changed"
          rows={GROUPS.map((g) => ({
            id: g.name,
            name: g.name,
            mark: { icon: "group" },
            line: groupOpensWords(g.name),
            checked: now.groups.includes(g.name),
            initialChecked: saved.groups.includes(g.name),
            // The group's page; the lab says where it would go.
            render: (
              <button
                type="button"
                onClick={() => {
                  onNote(`Opens the group ${g.name}.`);
                }}
              />
            ),
          }))}
          onChange={(group, on) => {
            set({
              groups: on
                ? [...now.groups, group]
                : now.groups.filter((x) => x !== group),
            });
          }}
        />
      </div>
    </PageSection>
  );
}

// ---- What alex may change (3.5) ---------------------------------------------------------------

function Powers({
  name,
  you,
  person,
  saved,
  now,
  set,
}: {
  name: string;
  you: boolean;
  person: LabPerson;
  saved: Settings;
  now: Settings;
  set: (patch: Partial<Settings>) => void;
}) {
  const others = person.system;
  const warned = warnedSystemGroups(person);
  return (
    <PageSection id="pp-powers" heading={`What ${name} may change`}>
      <div className="lzs-who">
        <p className="lzp-prose lzp-muted">
          Everyone can open the shared folders they are given access to, and
          sign in here to change their own password. These choices give more.
        </p>
        <ChoiceCards<Role>
          label={`What ${name} may change`}
          name="role"
          value={now.admin ? "admin" : "user"}
          onChange={(role) => {
            set({ admin: role === "admin" });
          }}
          options={[
            {
              value: "user",
              title: "Uses shared folders",
              line: "Opens the shared folders they are given, and changes their own password.",
              ...(you
                ? {
                    unavailable:
                      "You cannot take away your own administrator rights. Another administrator can.",
                  }
                : {}),
            },
            {
              value: "admin",
              title: "Administrator of this NAS",
              line: "Can change every setting, and read and delete every file. Choose this only for someone you trust with everything.",
              glyph: (
                <ShieldUser aria-hidden="true" className="pp-card-glyph" />
              ),
              ...(now.admin && !saved.admin
                ? {
                    warn: `Make ${name} an administrator only if you trust them with everything on this NAS. An administrator can also take your own rights away.`,
                  }
                : {}),
            },
          ]}
        />
        <div className="lzs-settings pp-ssh">
          <SettingRow
            label="May sign in over SSH"
            hint={`Lets ${name} sign in to the NAS's command line from another computer, type commands, and copy files with SFTP. Most people never need it.`}
            checked={now.ssh}
            onChange={(ssh) => {
              set({ ssh });
            }}
            {...(now.ssh && !saved.ssh
              ? {
                  warn: `With SSH, ${name} can run programs on the NAS and open every file their account can reach, not only through shared folders.`,
                }
              : {})}
          />
        </div>
        {others.length > 0 ? (
          <div className="pp-system">
            <h3 className="pp-h3">Other system groups</h3>
            <p className="lzp-small lzp-muted">
              {name} is also in these groups, set in the classic interface or by
              an add-on. They are kept when you save here.
            </p>
            {warned.length > 0 ? (
              <p className="lzs-warn-line">
                <TriangleAlert aria-hidden="true" className="size-4" />
                {listWords(warned)} give control over the NAS itself, as an
                administrator has. Take {name} out of them in the classic
                interface if that is not meant.
              </p>
            ) : null}
            <ul className="pp-system-list">
              {others.map((g) => (
                <li key={g}>
                  <Identifier>{g}</Identifier>{" "}
                  {SYSTEM_GROUP_WORDS[g]?.words ?? ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </PageSection>
  );
}

// ---- Password (3.6) and Delete (3.9) ----------------------------------------------------------

function ActionRow({
  icon,
  title,
  line,
  blocked,
  button,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  line: ReactNode;
  blocked?: string;
  button?: string;
  onPress?: () => void;
}) {
  const whyId = useId();
  return (
    <div className="lzs-gone-rows">
      <div className="lzs-gone-row">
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
        {button ? (
          <Button
            variant="neutral"
            aria-disabled={blocked ? true : undefined}
            aria-describedby={blocked ? whyId : undefined}
            onClick={() => {
              if (!blocked) {
                onPress?.();
              }
            }}
          >
            {button}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Password({
  name,
  you,
  onOpen,
  onNote,
}: {
  name: string;
  you: boolean;
  onOpen: () => void;
  onNote: Note;
}) {
  return (
    <PageSection id="pp-password" heading="Password">
      <div className="lzs-section-body">
        {you ? (
          <ActionRow
            icon={<KeyRound aria-hidden="true" className="size-5" />}
            title="Password"
            line={
              <>
                Change your own password under Your account.{" "}
                <button
                  type="button"
                  className={routerLinkClass}
                  onClick={() => {
                    onNote("Opens Your account, Change your password.");
                  }}
                >
                  Change your password
                </button>
              </>
            }
          />
        ) : (
          <ActionRow
            icon={<KeyRound aria-hidden="true" className="size-5" />}
            title="Password"
            line={`It is never shown. A new one works at once, for signing in here and from ${name}'s computers.`}
            button="Set a new password…"
            onPress={onOpen}
          />
        )}
      </div>
    </PageSection>
  );
}

function Delete({
  name,
  you,
  onOpen,
}: {
  name: string;
  you: boolean;
  onOpen: () => void;
}) {
  return (
    <PageSection id="pp-delete" heading="Delete">
      <div className="lzs-section-body">
        <ActionRow
          icon={<Trash2 aria-hidden="true" className="size-5" />}
          title={`Delete ${name}`}
          line={`Deleting ${name} removes their account: they can no longer sign in here or open shared folders from their computers. Their files stay on the NAS.`}
          blocked={
            you
              ? "You cannot delete the account you are signed in with. Another administrator can."
              : undefined
          }
          button={`Delete ${name}…`}
          onPress={onOpen}
        />
      </div>
    </PageSection>
  );
}

// ---- Details (3.7) ----------------------------------------------------------------------------

function Details({
  person,
  now,
  set,
  onNote,
}: {
  person: LabPerson;
  now: Settings;
  set: (patch: Partial<Settings>) => void;
  onNote: Note;
}) {
  const name = person.name;
  const uid = 1000 + PEOPLE.findIndex((x) => x.name === name);
  return (
    <PageSection id="pp-details" heading="Details">
      <div className="pp-details">
        <Field>
          <FieldLabel>Description</FieldLabel>
          <FieldControl
            width="wide"
            maxLength={65}
            value={now.description}
            onChange={(event) => {
              set({ description: event.target.value });
            }}
          />
          <FieldHint>
            Shown in lists, to help you tell people apart. Windows and Mac
            computers may show it too.
          </FieldHint>
        </Field>
        <Field>
          <FieldLabel>Email address</FieldLabel>
          <FieldControl
            type="email"
            width="wide"
            autoComplete="off"
            value={now.email}
            onChange={(event) => {
              set({ email: event.target.value });
            }}
          />
          <FieldHint>
            Email that the NAS sends to this person, such as messages from
            scheduled jobs, goes to this address.
          </FieldHint>
        </Field>
        <FactList>
          <FactListItem>
            <FactListLabel>Home folder</FactListLabel>
            <FactListValue className="pp-fact-line">
              Home folders are off.{" "}
              <button
                type="button"
                className={routerLinkClass}
                onClick={() => {
                  onNote("Opens Home folders.");
                }}
              >
                Home folders settings
              </button>
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>SSH keys</FactListLabel>
            <FactListValue>
              {person.keys === 0 ? (
                <span className="lzp-muted">None</span>
              ) : (
                `${String(person.keys)} SSH ${person.keys === 1 ? "key" : "keys"}, added in the classic interface.`
              )}
            </FactListValue>
          </FactListItem>
          <FactListItem>
            <FactListLabel>Can change their own details</FactListLabel>
            <FactListValue>
              Yes{" "}
              <span className="lzp-muted">Set in the classic interface.</span>
            </FactListValue>
          </FactListItem>
        </FactList>
        <Disclosure>
          <DisclosureTrigger>Why can't I rename {name}?</DisclosureTrigger>
          <DisclosurePanel>
            <p className="lzp-prose lzp-muted">
              The name is what {name} signs in with, and what every shared
              folder's access list uses. To use another name, add a new person,
              give them the same access, and delete this one. Files that belong
              to {name} keep belonging to the old account.
            </p>
          </DisclosurePanel>
        </Disclosure>
        <Disclosure>
          <DisclosureTrigger>Technical details</DisclosureTrigger>
          <DisclosurePanel>
            <FactList>
              <FactListItem>
                <FactListLabel>Account number</FactListLabel>
                <FactListValue className="tabular-nums">{uid}</FactListValue>
              </FactListItem>
              <FactListItem>
                <FactListLabel>Main group</FactListLabel>
                <FactListValue>
                  <Identifier>users</Identifier>
                </FactListValue>
              </FactListItem>
              <FactListItem>
                <FactListLabel>Command-line program</FactListLabel>
                <FactListValue>
                  <Identifier>
                    {person.ssh ? "/usr/bin/sh" : "/usr/sbin/nologin"}
                  </Identifier>
                </FactListValue>
              </FactListItem>
              <FactListItem>
                <FactListLabel>Home folder path</FactListLabel>
                <FactListValue>
                  <span className="lzp-muted">None</span>
                </FactListValue>
              </FactListItem>
            </FactList>
          </DisclosurePanel>
        </Disclosure>
      </div>
    </PageSection>
  );
}

// ---- Dialogs ----------------------------------------------------------------------------------

function PowersDialog({
  name,
  open,
  onOpenChange,
  saved,
  now,
  others,
  onConfirm,
}: {
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saved: Settings;
  now: Settings;
  others: readonly string[];
  onConfirm: () => void;
}) {
  const items: string[] = [];
  if (now.admin !== saved.admin) {
    items.push(
      now.admin
        ? `${name} becomes an administrator of this NAS. The next time they sign in, they can change every setting, read and delete every file, and add or remove people.`
        : `${name} is no longer an administrator. They can still open the shared folders they have access to and change their own password.`,
    );
  }
  if (now.ssh !== saved.ssh) {
    items.push(
      now.ssh
        ? `${name} may sign in over SSH and use the NAS's command line.`
        : `${name} can no longer sign in over SSH or copy files with SFTP. Anything that signs in to the NAS as ${name}, such as a backup from another computer, stops working.`,
    );
  }
  const adminChanges = now.admin !== saved.admin;
  const sshChanges = now.ssh !== saved.ssh;
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      title={`Change what ${name} can do?`}
      confirmLabel="Save changes"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
    >
      <ul className="pp-dialog-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="lzs-dialog-facts">
        {adminChanges
          ? "Applies from their next sign-in. If they are signed in now, ask them to sign out and in again."
          : "This takes effect as soon as you save. It does not wait for Apply."}
        {adminChanges && sshChanges
          ? " SSH sign-in changes as soon as you save. It does not wait for Apply."
          : ""}
      </p>
      {others.length > 0 ? (
        <p className="lzs-dialog-facts">Also saves: {listWords(others)}.</p>
      ) : null}
    </ConfirmDialog>
  );
}

function PasswordDialog({
  name,
  open,
  onOpenChange,
  onNote,
}: {
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNote: Note;
}) {
  // Held only while the dialog is open, and cleared when it closes, whatever happened (UI-6).
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [problem, setProblem] = useState<"empty" | "mismatch" | null>(null);
  const close = () => {
    setPassword("");
    setAgain("");
    setProblem(null);
    onOpenChange(false);
  };
  const submit = () => {
    if (password === "") {
      setProblem("empty");
      return;
    }
    if (password !== again) {
      setProblem("mismatch");
      return;
    }
    close();
    onNote(`The password of ${name} is changed. It works now.`);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          onOpenChange(true);
        } else {
          close();
        }
      }}
    >
      <DialogContent className="lzp-dialog">
        <DialogHeader>
          <DialogTitle>Set a new password for {name}</DialogTitle>
          <DialogDescription>
            {name} signs in with the new password from now on, here and from
            their computers. Computers and phones that saved the old password to
            open shared folders must be given the new one.
          </DialogDescription>
        </DialogHeader>
        <NewPasswordFields
          password={{
            label: "New password",
            hint: `A long password that ${name} uses nowhere else is hardest to guess.`,
            error: problem === "empty" ? "Enter a new password." : undefined,
            value: password,
            onValueChange: setPassword,
          }}
          confirmation={{
            label: "Type it again",
            error:
              problem === "mismatch"
                ? "The two passwords are not the same."
                : undefined,
            value: again,
            onValueChange: setAgain,
          }}
          revealLabels={{ show: "Show password", hide: "Hide password" }}
          notice={
            <span className="pp-http">
              This connection is not encrypted, so this password can be read by
              others on your network.{" "}
              <button
                type="button"
                className={routerLinkClass}
                onClick={() => {
                  onNote("Opens the HTTPS settings.");
                }}
              >
                Turn on HTTPS
              </button>
            </span>
          }
        />
        <DialogFooter>
          <Button variant="neutral" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            Set password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The account goes, struck through with its badge; the folders and their files stay, drawn kept. */
function GonePicture({
  person,
  opensCount,
}: {
  person: LabPerson;
  opensCount: number;
}) {
  return (
    <svg
      viewBox="0 0 330 124"
      className="lf-picture sh-reach pd-picture"
      aria-hidden="true"
      focusable="false"
    >
      <Line d="M 84 52 H 216" on={false} />
      <g className="pd-person">
        <rect
          className="pd-plate"
          x={20}
          y={20}
          width={64}
          height={64}
          rx={14}
        />
        <circle className="pd-avatar" cx={52} cy={52} r={20} />
        <text className="pd-initials" x={52} y={56.5}>
          {initials(person.name)}
        </text>
        <path className="pd-strike" d="M 26 26 L 78 78" />
        {person.admin ? (
          <g transform="translate(81 23)">
            <circle className="pd-badge" r={10} />
            <path className="pd-strike" d="M -6 -6 L 6 6" />
          </g>
        ) : null}
        <text className="lf-pic-label pd-name" x={52} y={102}>
          {person.name}
        </text>
        <text className="lf-pic-fact" x={52} y={116}>
          account goes
        </text>
      </g>
      <Cut
        at={{ x: 150, y: 52 }}
        tone="muted"
        words={["Access", "goes"]}
        place="above"
      />
      <Node x={262} y={52} w={68} h={56} icon="shared-folder" state="on" />
      <text className="lf-pic-label" x={262} y={98}>
        {opensCount === 1
          ? "1 shared folder"
          : `${String(opensCount)} shared folders`}
      </text>
      <text className="lf-pic-fact" x={262} y={112}>
        stay, with every file
      </text>
    </svg>
  );
}

function DeleteDialog({
  person,
  saved,
  open,
  onOpenChange,
  onNote,
}: {
  person: LabPerson;
  saved: Settings;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNote: Note;
}) {
  const name = person.name;
  const [offLists, setOffLists] = useState(true);
  const listed = FOLDERS.map((f) => f.name).filter(
    (f) => PRIVILEGES[f]?.people[name] !== undefined,
  );
  const leftEmpty = listed.filter((f) => {
    const folder = FOLDERS.find((x) => x.name === f);
    return folder?.smb && !folder.guest && !othersCanOpen(f, name);
  });
  const goes = [
    `Their account and password: ${name} can no longer sign in here, or open shared folders from their computers.`,
    ...(saved.admin ? ["Their administrator rights."] : []),
    ...(saved.ssh ? ["Their SSH sign-in."] : []),
    ...(person.keys > 0
      ? [
          person.keys === 1
            ? "Their SSH key."
            : `Their ${String(person.keys)} SSH keys.`,
        ]
      : []),
    ...(saved.groups.length > 0
      ? [`Their membership of ${listWords(saved.groups)}.`]
      : []),
    ...(saved.email
      ? [`Their email address on this NAS, ${saved.email}.`]
      : []),
  ];
  const opensCount = openFolders(decide(saved.own, saved.groups)).all.length;
  return (
    <TypeToConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      className="lzp-dialog"
      title={`Delete ${name}?`}
      sections={[
        { title: "What goes", items: goes },
        {
          title: "What stays",
          items: [
            "Their files, wherever they are on the NAS. The files keep their old owner, who is then shown as a number. A person you add later may be given the same number and so become the owner of these files.",
          ],
        },
      ]}
      {...(listed.length > 0
        ? {
            checkbox: {
              label: `Also take ${name} off the access ${listed.length === 1 ? "list" : "lists"} of ${String(listed.length)} shared ${listed.length === 1 ? "folder" : "folders"}: ${listWords(listed)}.`,
              hint: `If you leave this, those folders keep an entry for ${name}, and a person you add later with the same name gets that access.`,
              ...(offLists && leftEmpty.length > 0
                ? {
                    note: `After this, nobody can open ${listWords(leftEmpty)} from other computers: ${name} was the only one with access.`,
                  }
                : {}),
              checked: offLists,
              onCheckedChange: setOffLists,
            },
          }
        : {})}
      confirmText={name}
      prompt={`Type ${name} to confirm.`}
      confirmLabel="Delete person"
      cancelLabel="Cancel"
      onConfirm={() => {
        onOpenChange(false);
        onNote(`Deletes ${name}. Their files stay on the NAS.`);
      }}
    >
      <div className="lzp-dialog-picture">
        <GonePicture person={person} opensCount={opensCount} />
      </div>
      <p className="lzs-dialog-facts">
        Scheduled jobs, the Rsync server or add-ons set to use {name} stop
        working for them. This page cannot list them; look in the classic
        interface.
      </p>
    </TypeToConfirmDialog>
  );
}
