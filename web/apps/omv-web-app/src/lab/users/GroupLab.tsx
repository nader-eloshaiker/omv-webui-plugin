// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: a group's page, redesigned (docs/design/redesign-users.md 6). The answer in the header
// with the group picture beside it on its plate; Who is in it (one switch per person); What the group
// can open (the folder rows, users 9.5's line where members have their own choice); Details; and the
// delete row with its dialog. Members, folder access and the description are counted by one save bar:
// one setGroup, then setPrivileges per folder, with no confirmation (users 9.4) and the last-access
// refusal checked first. Development only (UI-11): every button only changes this page's state, shows
// a note or opens its confirmation; nothing is read or written (UI-4).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ConfirmDialog,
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
  GroupPicture,
  Icon,
  Page,
  PageHeader,
  PageSection,
  panelClass,
  PeoplePicker,
  type PeoplePickerRow,
  SwitchPicker,
} from "@atrium-ui/react-ui-components";
import { CircleAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import { routerLinkClass } from "../../shell/linkClass.ts";
import "../zfs/zfs-pages.css";
import {
  type Access,
  ACCESS_OPTIONS,
  DATA_DRIVE,
  FOLDERS,
  groupPictureProps,
  GROUPS,
  initials,
  type LabGroup,
  lastAccess,
  LevelWord,
  listWords,
  membersSentence,
  opened,
  opensSentence,
  ownLine,
  PEOPLE,
} from "./groupData.ts";
import { ActRow, type Note, PendingMark, ReadAt } from "./groupParts.tsx";

interface Settings {
  members: readonly string[];
  access: Readonly<Record<string, Access>>;
  description: string;
}

const FAMILY = GROUPS.find((g) => g.name === "family") as LabGroup;
const GUESTS = GROUPS.find((g) => g.name === "guests") as LabGroup;

const settingsOf = (g: LabGroup): Settings => ({
  members: g.members,
  access: g.access,
  description: g.line,
});

const level = (a: Readonly<Record<string, Access>>, folder: string) =>
  a[folder] ?? "none";

/** What changed, for the save bar: one count per person, per folder and for the description. */
function changes(group: string, saved: Settings, now: Settings) {
  const added = now.members.filter((m) => !saved.members.includes(m));
  const removed = saved.members.filter((m) => !now.members.includes(m));
  const folders = FOLDERS.filter(
    (f) => level(now.access, f.name) !== level(saved.access, f.name),
  ).map((f) => f.name);
  const description = now.description !== saved.description ? 1 : 0;
  const parts = [
    added.length > 0 ? `${listWords(added)} added to ${group}` : "",
    removed.length > 0 ? `${listWords(removed)} taken out` : "",
    folders.length > 0 ? `access to ${listWords(folders)}` : "",
    description > 0 ? "the description" : "",
  ].filter(Boolean);
  return {
    count: added.length + removed.length + folders.length + description,
    words: parts.join("; "),
    members: added.length + removed.length > 0,
    folders,
    description: description > 0,
  };
}

export function GroupLab({ state, onNote }: { state: string; onNote: Note }) {
  const group = state === "nobody" ? GUESTS : FAMILY;
  const name = group.name;
  const start = settingsOf(group);
  const [saved, setSaved] = useState<Settings>(start);
  const [now, setNow] = useState<Settings>(
    state === "changes"
      ? {
          ...start,
          members: [...start.members, "kim"],
          access: { ...start.access, Documents: "ro" },
        }
      : start,
  );
  const [pending, setPending] = useState<{ who: boolean; access: boolean }>({
    who: false,
    access: false,
  });
  const [refused, setRefused] = useState<string | null>(null);
  const [dialog, setDialog] = useState(state === "delete");
  const [alsoAccess, setAlsoAccess] = useState(true);
  const set = (patch: Partial<Settings>) => {
    setNow((n) => ({ ...n, ...patch }));
    setRefused(null);
  };
  const diff = changes(name, saved, now);

  const save = () => {
    // Users 0.10: checked before any write; it refuses the whole save.
    const last = FOLDERS.find(
      (f) =>
        diff.folders.includes(f.name) &&
        lastAccess(name, f, level(now.access, f.name)),
    );
    if (last) {
      setRefused(last.name);
      return;
    }
    setSaved(now);
    setPending((p) => ({
      who: p.who || diff.members || diff.description,
      access: p.access || diff.folders.length > 0,
    }));
    onNote(
      `${name} saved. The page would write ${listWords(
        [
          diff.members || diff.description ? "the group (setGroup)" : "",
          diff.folders.length > 0
            ? `access to ${listWords(diff.folders)} (setPrivileges)`
            : "",
        ].filter(Boolean),
      )}, in that order`,
    );
  };

  const picture = groupPictureProps(
    { name, line: saved.description },
    saved,
    now,
  );

  return (
    <Page className="max-w-5xl">
      <PageHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#groups"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens Groups.");
              }}
            >
              Groups
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        title={
          <div className="lzp-title">
            <span className="lzp-plate" aria-hidden="true">
              <Icon name="group" size={24} />
            </span>
            <h1
              className="text-title text-foreground"
              aria-label={`Group ${name}`}
            >
              {name}
            </h1>
          </div>
        }
        subtitle={saved.description || "Group"}
        aside={
          <div
            className={panelClass({ ground: "plate", className: "lzs-plate" })}
          >
            <GroupPicture {...picture} />
          </div>
        }
      >
        <div role="status" className="lzp-answer-block">
          <p className="lzp-answer">
            {saved.members.length === 0
              ? membersSentence(name, saved.members)
              : opensSentence(name, saved.access)}{" "}
            {saved.members.length === 0
              ? opensSentence(name, saved.access)
              : membersSentence(name, saved.members)}
          </p>
          {pending.who || pending.access ? (
            <p className="lzs-pending">
              Saved. Your changes reach computers when you apply them.
            </p>
          ) : null}
        </div>
        <ReadAt what={`the group ${name}`} onNote={onNote} />
        <nav aria-label="On this page">
          <ul className="lzp-jump">
            {[
              ["who", "Who is in it"],
              ["open", `What ${name} can open`],
              ["details", "Details"],
              ["delete", "Delete"],
            ].map(([id, label]) => (
              <li key={id}>
                <a href={`#gp-${id ?? ""}`} className={routerLinkClass}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      <PageSection
        id="gp-who"
        heading={<>Who is in it{pending.who ? <PendingMark /> : null}</>}
      >
        <div className="lzs-who">
          <p className="lzp-prose">
            Everyone in {name} gets the access the group has to shared folders.
          </p>
          <div className="lf-picker">
            <p className="lf-picker-head">
              People
              <span className="lf-picker-count">
                {now.members.length} of {PEOPLE.length} people are in {name}
              </span>
            </p>
            <SwitchPicker
              aria-label={`Who is in ${name}`}
              switchLabel={() => `In ${name}`}
              rowLabel={(person) => `In ${name}: ${person}`}
              changedLabel="Changed"
              rows={PEOPLE.map((p) => ({
                id: p.name,
                name: p.name,
                mark: { initials: initials(p.name) },
                nameNote: p.you ? "You" : undefined,
                line: p.line || undefined,
                checked: now.members.includes(p.name),
                initialChecked: saved.members.includes(p.name),
              }))}
              onChange={(id, on) => {
                set({
                  members: on
                    ? PEOPLE.map((p) => p.name).filter(
                        (n) => n === id || now.members.includes(n),
                      )
                    : now.members.filter((m) => m !== id),
                });
              }}
            />
          </div>
          {pending.who ? (
            <p className="lzp-small lzp-muted">
              Computers that are connected now may need to connect again to use
              the new groups.
            </p>
          ) : null}
        </div>
      </PageSection>

      <PageSection
        id="gp-open"
        heading={
          <>
            What {name} can open{pending.access ? <PendingMark /> : null}
          </>
        }
      >
        <div className="lzs-who" data-flagged={refused ? true : undefined}>
          <p className="lzp-prose">
            Choose which shared folders the members of {name} may open from
            other computers. The same choices are on each shared folder’s page.
          </p>
          {refused ? (
            <p className="lzs-flag">
              <CircleAlert aria-hidden="true" className="size-4" />
              {name} is the only one with access to {refused}, which is shared
              with Windows and Mac computers. Give someone else access on its
              page, or stop sharing it, first.
            </p>
          ) : null}
          <PeoplePicker<Access>
            aria-label={`What ${name} can open`}
            options={ACCESS_OPTIONS}
            accessValues={["rw", "ro"]}
            invalid={refused !== null}
            rows={FOLDERS.map((f): PeoplePickerRow<Access> => ({
              id: f.name,
              mark: { icon: "shared-folder" },
              name: f.name,
              line:
                ownLine(f, now.members) ?? (f.line || `On ${DATA_DRIVE.name}`),
              value: level(now.access, f.name),
              initialValue: level(saved.access, f.name),
            }))}
            rowLabel={(folder) => `What ${name} may do in ${folder}`}
            changedLabel="Changed"
            onChange={(folder, value) => {
              set({ access: { ...now.access, [folder]: value } });
            }}
          />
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
              Why can someone still not open a folder?
            </DisclosureTrigger>
            <DisclosurePanel>
              <p className="lzp-prose lzp-muted">
                A person’s own choice for a folder wins over their groups’. The
                folder’s file permissions on the NAS can also stop people.
                Folders made in this interface let in everyone given access
                here.{" "}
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

      <PageSection id="gp-details" heading="Details">
        <div className="lzs-who">
          <Field className="lg-field">
            <FieldLabel>Description</FieldLabel>
            <FieldControl
              width="full"
              maxLength={65}
              value={now.description}
              onChange={(event) => {
                set({ description: event.target.value });
              }}
            />
            <FieldHint>
              Shown in lists, to help you tell groups apart.
            </FieldHint>
          </Field>
          <Disclosure>
            <DisclosureTrigger>Why can't I rename {name}?</DisclosureTrigger>
            <DisclosurePanel>
              <p className="lzp-prose lzp-muted">
                The name is what every shared folder’s access list uses. To use
                another name, add a new group with the same members and access,
                and delete this one.
              </p>
            </DisclosurePanel>
          </Disclosure>
          <Disclosure>
            <DisclosureTrigger>Technical details</DisclosureTrigger>
            <DisclosurePanel>
              <FactList>
                <FactListItem>
                  <FactListLabel>Group number</FactListLabel>
                  <FactListValue className="lg-figure-value">
                    {group.gid}
                  </FactListValue>
                </FactListItem>
              </FactList>
            </DisclosurePanel>
          </Disclosure>
        </div>
      </PageSection>

      <PageSection id="gp-delete" heading="Delete">
        <div className="lzs-gone-rows">
          <ActRow
            warn
            icon={<Trash2 aria-hidden="true" className="size-5" />}
            title={`Delete ${name}`}
            line={`Deleting ${name} takes everyone out of it and removes it. The people stay on the NAS, with their own access.`}
            button="Delete…"
            onPress={() => {
              setAlsoAccess(true);
              setDialog(true);
            }}
          />
        </div>
      </PageSection>

      {diff.count > 0 || refused ? (
        <div
          className="lzs-savebar"
          role="region"
          aria-label="Changes not saved"
          data-refused={refused ? true : undefined}
        >
          <div className="lzs-savebar-words" aria-live="polite">
            {refused ? (
              <p className="lzs-flag">
                <CircleAlert aria-hidden="true" className="size-4" />
                Nothing was saved: {refused} would be left with nobody who can
                open it.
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
                setRefused(null);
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

      <DeleteDialog
        group={group}
        saved={saved}
        open={dialog}
        alsoAccess={alsoAccess}
        onAlsoAccess={setAlsoAccess}
        onOpenChange={setDialog}
        onNote={onNote}
      />
    </Page>
  );
}

function DeleteDialog({
  group,
  saved,
  open,
  alsoAccess,
  onAlsoAccess,
  onOpenChange,
  onNote,
}: {
  group: LabGroup;
  saved: Settings;
  open: boolean;
  alsoAccess: boolean;
  onAlsoAccess: (checked: boolean) => void;
  onOpenChange: (open: boolean) => void;
  onNote: Note;
}) {
  const name = group.name;
  const members = saved.members;
  const folders = opened(saved.access);
  const folderWords = listWords(
    folders.map((f) => `${f.name} (${LevelWord[f.level]})`),
  );
  const count = members.length;
  const who =
    count === 0
      ? "Nobody is in it."
      : `${count === 1 ? "1 person is" : `${String(count)} people are`} taken out of it: ${listWords(members)}. ${
          folders.length > 0
            ? `They stay on the NAS, but lose the access the group gave them: ${folderWords}.`
            : "They stay on the NAS."
        }`;
  const picture = groupPictureProps({ name, line: saved.description }, saved);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      variant="destructive"
      className="lzp-dialog"
      title={`Delete the group ${name}?`}
      description={who}
      checkbox={
        folders.length > 0
          ? {
              label: `Also take ${name} off the access ${
                folders.length === 1
                  ? "list of 1 shared folder"
                  : `lists of ${String(folders.length)} shared folders`
              }: ${listWords(folders.map((f) => f.name))}.`,
              hint: `If you leave this, those folders keep an entry for ${name}, and a group you add later with the same name gets that access.`,
              checked: alsoAccess,
              onCheckedChange: onAlsoAccess,
            }
          : undefined
      }
      confirmLabel="Delete group"
      cancelLabel="Cancel"
      onConfirm={() => {
        onOpenChange(false);
        onNote(
          `Deletes ${name}: takes everyone out, deletes the group${
            alsoAccess && folders.length > 0
              ? ", and takes it off the access lists"
              : ""
          }`,
        );
      }}
    >
      <div className="lzp-dialog-picture">
        <GroupPicture
          {...picture}
          group={{ name, line: saved.description, state: "struck" }}
          membersLine={count > 0 ? "They stay on the NAS" : undefined}
        />
      </div>
    </ConfirmDialog>
  );
}
