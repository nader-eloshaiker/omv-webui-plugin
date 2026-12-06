// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the rsync server, redesigned (docs/design/redesign-services.md 5). The answer, "Not
// encrypted" once under it, and the door switch, with the door picture beside them; the folders
// offered as the page's reason, second. The save bar counts the door switch only: offering, changing
// and stopping a folder keep their dialogs, which write when their button is pressed, because a sign-in
// holds a password that never waits in a save bar (services 0.8, UI-6). Development only (UI-11):
// every button only changes this page's state, shows a note or opens its dialog; nothing is read or
// written (UI-4).
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldHint,
  FieldLabel,
  Icon,
  Input,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  NewPasswordFields,
  Page,
  PageSection,
  PairStack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Ellipsis, LockKeyhole, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ChoiceCards, SettingRow } from "../forms/parts.tsx";
import {
  HOME_RANGE,
  HOST,
  RSYNC_ITEMS,
  RSYNC_MODULES,
  RSYNC_NOT_OFFERED,
  type RsyncModule,
} from "./serviceData.ts";
import {
  Answer,
  ClassicLine,
  DoorPlate,
  DoorSwitch,
  FolderCell,
  HeaderFoot,
  type Note,
  NothingYet,
  ServiceHeader,
  ServiceSaveBar,
  WarnLine,
  WhatIs,
} from "./servicePage.tsx";
import { Address } from "./SmbLab.tsx";
import { count, listWords } from "./words.ts";

interface Fixture {
  enable: boolean;
  modules: readonly RsyncModule[];
  dialog?: { kind: "offer" } | { kind: "stop"; folder: string };
}

const base: Fixture = { enable: true, modules: RSYNC_MODULES };

const FIXTURES: Record<string, Fixture> = {
  on: base,
  off: { ...base, enable: false },
  offer: { ...base, dialog: { kind: "offer" } },
  stop: { ...base, dialog: { kind: "stop", folder: "Backup" } },
  nothing: { ...base, modules: [] },
};

const address = (name: string) => `rsync://${HOST}/${name}/`;

/** The open lock: nothing on this way in is encrypted. */
function OpenLockGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x={4.5} y={11} width={15} height={10} rx={2} />
      <path d="M8 11V7.5a4 4 0 0 1 7.6-1.7" />
    </svg>
  );
}

type Dialogs =
  | { kind: "offer" }
  | { kind: "change"; folder: string }
  | { kind: "stop"; folder: string }
  | null;

export function RsyncdLab({ state, onNote }: { state: string; onNote: Note }) {
  const f = FIXTURES[state] ?? base;
  const [saved, setSaved] = useState(f.enable);
  const [enable, setEnable] = useState(f.enable);
  const [pending, setPending] = useState(false);
  const [light, setLight] = useState(0);
  const [dialog, setDialog] = useState<Dialogs>(f.dialog ?? null);

  // Problems first (a folder without a password), then by name.
  const modules = [...f.modules].sort(
    (a, b) =>
      Number(a.signIn !== null) - Number(b.signIn !== null) ||
      a.name.localeCompare(b.name),
  );
  const names = [...f.modules].map((m) => m.name).sort();
  const doorChanged = enable !== saved;
  const notApplied = pending || (doorChanged && enable);

  const picture = {
    kind: "rsync" as const,
    knock: ["Other computers", "with rsync"],
    door: "rsync",
    port: "Port 873",
    state: enable ? ("running" as const) : ("off" as const),
    stateWord: !enable ? "Off" : notApplied ? "Not applied yet" : "Running",
    cutWords: ["Off"],
    pending: notApplied && enable,
    lineWord: "Not encrypted",
    items: RSYNC_ITEMS,
    emptyWord: "No folder offered yet",
    light,
  };

  const notEncrypted = (
    <WarnLine plain icon={<OpenLockGlyph />}>
      The rsync server does not encrypt. Files and passwords cross the network
      as they are. Use it only on a network you trust.{" "}
      <button
        type="button"
        className={routerLinkClass}
        onClick={() => {
          onNote("Opens SSH.");
        }}
      >
        Copy over SSH instead
      </button>
    </WarnLine>
  );
  const port = <p className="lzp-small lzp-muted">It listens on port 873.</p>;

  let answer: ReactNode;
  if (!saved) {
    answer = (
      <Answer
        status="disabled"
        word="Off"
        after={
          <>
            {names.length > 0 ? (
              <p className="lzp-small lzp-muted">
                {count(names.length, "folder stays", "folders stay")} offered
                for when it is on again: {listWords(names)}.
              </p>
            ) : null}
            {notEncrypted}
          </>
        }
      >
        No folder is offered to other computers over rsync.
      </Answer>
    );
  } else if (pending) {
    answer = (
      <Answer status={null} word="Turned on." after={notEncrypted}>
        It starts when you apply the pending changes.
      </Answer>
    );
  } else if (names.length === 0) {
    answer = (
      <Answer
        status="ok"
        word="OK"
        after={
          <>
            {port}
            {notEncrypted}
          </>
        }
      >
        It is on, but no folder is offered yet.
      </Answer>
    );
  } else {
    answer = (
      <Answer
        status="ok"
        word="OK"
        after={
          <>
            {port}
            {notEncrypted}
          </>
        }
      >
        Other computers can copy to and from{" "}
        {count(names.length, "shared folder", "shared folders")} with rsync:{" "}
        {listWords(names)}.
      </Answer>
    );
  }

  const offer = (
    <Button
      variant="primary"
      onClick={() => {
        setDialog({ kind: "offer" });
      }}
    >
      <Icon name="shared-folder" mark="create" size={16} />
      Offer a folder…
    </Button>
  );

  return (
    <Page className="max-w-5xl">
      <ServiceHeader
        icon="service-rsync"
        name="Rsync server"
        term="rsync"
        picture={<DoorPlate {...picture} />}
      >
        {answer}
        <DoorSwitch
          label="Let other computers copy with rsync"
          checked={enable}
          changed={doorChanged}
          onChange={setEnable}
          line={
            enable
              ? "When it is off, other computers cannot copy to or from this NAS over rsync."
              : names.length > 0
                ? `When it is on, the ${count(names.length, "folder", "folders")} below are offered again.`
                : "When it is on, other computers can copy the folders you offer."
          }
        />
        <HeaderFoot
          what="the rsync server"
          onNote={onNote}
          jumps={[
            ["rsyncd-offered", "Folders offered"],
            ["rsyncd-settings", "Settings"],
          ]}
        />
        <WhatIs question="What is the rsync server?">
          <p>
            The rsync server lets other computers copy files to and from this
            NAS with rsync, for example another NAS that keeps its copies here.
          </p>
        </WhatIs>
      </ServiceHeader>

      <PageSection id="rsyncd-offered" heading="Folders offered">
        {modules.length === 0 ? (
          <NothingYet
            title={
              enable
                ? "No folder is offered to the rsync server yet."
                : "The rsync server is off, and no folder is offered to it yet."
            }
            line="Choose a folder, say what other computers may do with it, and who may connect."
            action={offer}
          />
        ) : (
          <PairStack>
            <TableToolbar aria-label="Folders offered" className="lg-toolbar">
              {offer}
            </TableToolbar>
            <Table aria-label="Folders offered" frameLabel="Folders offered">
              <TableHeader>
                <TableRow>
                  <TableHead>Folder</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Other computers may</TableHead>
                  <TableHead>Sign-in</TableHead>
                  <TableHead>Who may connect</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {modules.map((m) => (
                  <TableRow key={m.name} className="lzp-row">
                    <TableCell narrow="title">
                      <FolderCell name={m.name} onNote={onNote} />
                    </TableCell>
                    <TableCell label="Address">
                      <Address
                        text={address(m.name)}
                        label={`Copy the rsync address of ${m.name}`}
                      />
                    </TableCell>
                    <TableCell label="Other computers may">
                      {m.may === "both"
                        ? "Copy to and from it"
                        : "Copy from it"}
                    </TableCell>
                    <TableCell label="Sign-in">
                      {m.signIn ? (
                        <span className="ls-icon-word">
                          <LockKeyhole aria-hidden="true" className="size-4" />
                          Name and password: {m.signIn}
                        </span>
                      ) : (
                        <span className="ls-address-stack">
                          <span className="ls-warn-word">
                            <TriangleAlert
                              aria-hidden="true"
                              className="size-4"
                            />
                            No password
                          </span>
                          <span className="ls-cell-line">
                            Anyone who may connect can use it without a
                            password.
                          </span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell label="Who may connect">
                      {m.whoWarn ? (
                        <span className="ls-warn-word">{m.who}</span>
                      ) : (
                        m.who
                      )}
                    </TableCell>
                    <TableCell className="lg-end">
                      <Menu>
                        <MenuTrigger
                          render={
                            <Button
                              variant="plain"
                              size="icon-sm"
                              aria-label={`More for ${m.name}`}
                            />
                          }
                        >
                          <Ellipsis aria-hidden="true" />
                        </MenuTrigger>
                        <MenuContent align="end">
                          <MenuItem
                            onClick={() => {
                              setDialog({ kind: "change", folder: m.name });
                            }}
                          >
                            Change…
                          </MenuItem>
                          <MenuSeparator />
                          <MenuItem
                            onClick={() => {
                              setDialog({ kind: "stop", folder: m.name });
                            }}
                          >
                            Stop offering…
                          </MenuItem>
                        </MenuContent>
                      </Menu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </PairStack>
        )}
      </PageSection>

      <PageSection id="rsyncd-settings" heading="Settings">
        <ClassicLine
          line="The port and other rsync server options are in the classic interface."
          link="Rsync server settings in the classic interface"
          href="/#/services/rsync/server/settings"
        />
      </PageSection>

      <ServiceSaveBar
        count={doorChanged ? 1 : 0}
        words={`The rsync server turned ${enable ? "on" : "off"}`}
        cuts={
          !enable && names.length > 0
            ? [
                {
                  id: "off",
                  text: `Turns off the rsync server. Other computers can no longer copy to or from ${listWords(names)}. Copy jobs on other computers that use them fail until it is on again. The files stay.`,
                },
              ]
            : []
        }
        writes={[{ what: "the rsync server's settings" }]}
        onDiscard={() => {
          setEnable(saved);
        }}
        onSaved={() => {
          setSaved(enable);
          setPending(enable && !saved);
          if (enable) {
            setLight((n) => n + 1);
          }
          onNote(
            "Saved. The page wrote the rsync server's settings (Rsyncd.setSettings, read-change-write)",
          );
        }}
      />

      {dialog?.kind === "offer" || dialog?.kind === "change" ? (
        <OfferDialog
          change={
            dialog.kind === "change"
              ? f.modules.find((m) => m.name === dialog.folder)
              : undefined
          }
          serverOff={!enable}
          onClose={() => {
            setDialog(null);
          }}
          onNote={onNote}
        />
      ) : null}
      {dialog?.kind === "stop" ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDialog(null);
            }
          }}
          className="lzp-dialog"
          variant="destructive"
          title={`Stop offering ${dialog.folder} to the rsync server?`}
          description={
            <>
              After the changes are applied, other computers cannot reach{" "}
              <code className="ls-mono">{address(dialog.folder)}</code>. Copy
              jobs on other computers that use it fail. The files stay on the
              NAS.
              {f.modules.find((m) => m.name === dialog.folder)?.signIn
                ? " Its name and password are removed with it."
                : ""}
            </>
          }
          confirmLabel="Stop offering"
          cancelLabel="Cancel"
          onConfirm={() => {
            setDialog(null);
            onNote(
              `Stops offering ${dialog.folder} (Rsyncd.deleteModule); the band shows it`,
            );
          }}
        />
      ) : null}
    </Page>
  );
}

type Connect = "signIn" | "one" | "network";

/**
 * "Offer a folder…" and "Change…" (services 10, recomposed): the folder as choice rows, "Other
 * computers may" as two cards, "Ask for a name and password" as a switch with its fields, who may
 * connect as cards. It writes when its button is pressed; the password is cleared on close (UI-6).
 */
function OfferDialog({
  change,
  serverOff,
  onClose,
  onNote,
}: {
  change?: RsyncModule;
  serverOff: boolean;
  onClose: () => void;
  onNote: Note;
}) {
  const [folder, setFolder] = useState<string>(
    change?.name ?? RSYNC_NOT_OFFERED[0].name,
  );
  const [name, setName] = useState(change?.name ?? RSYNC_NOT_OFFERED[0].name);
  const [may, setMay] = useState<"from" | "both">(change?.may ?? "from");
  const [ask, setAsk] = useState(change ? change.signIn !== null : true);
  const [user, setUser] = useState(change?.signIn ?? "");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [connect, setConnect] = useState<Connect>(
    change ? (change.who.startsWith("Only") ? "one" : "signIn") : "signIn",
  );
  const mayWords = may === "both" ? "copy to and from" : "copy from";
  const connectChoice: Connect = !ask && connect === "signIn" ? "one" : connect;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="ls-dialog">
        <DialogHeader>
          <DialogTitle>
            {change
              ? `Change how ${change.name} is offered`
              : "Offer a folder to the rsync server"}
          </DialogTitle>
          <DialogDescription>
            Other computers reach it at{" "}
            <code className="ls-mono">{address(name || "…")}</code>.
          </DialogDescription>
        </DialogHeader>
        {change ? null : (
          <div className="ls-dialog-step">
            <p className="ls-dialog-step-head">Which folder?</p>
            <ChoiceCards<string>
              label="Which folder"
              name="rsyncd-folder"
              value={folder}
              onChange={(v) => {
                setFolder(v);
                setName(v);
              }}
              options={RSYNC_NOT_OFFERED.map((x) => ({
                value: x.name,
                title: x.name,
                line: x.storage,
              }))}
            />
          </div>
        )}
        <Field>
          <FieldLabel>Offered as</FieldLabel>
          <Input
            width="name"
            value={name}
            disabled={change !== undefined}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <FieldHint>
            Other computers use this name: {address(name || "…")}.
          </FieldHint>
        </Field>
        <div className="ls-dialog-step">
          <p className="ls-dialog-step-head">Other computers may</p>
          <ChoiceCards<"from" | "both">
            label="Other computers may"
            name="rsyncd-may"
            value={may}
            onChange={setMay}
            options={[
              {
                value: "from",
                title: "Copy from it",
                line: "They can read and copy its files.",
              },
              {
                value: "both",
                title: "Copy to and from it",
                line: `They can also change and delete files in ${folder}.`,
              },
            ]}
          />
          <p className="lzp-small lzp-muted">
            Files copied in belong to the NAS&apos;s account for the rsync
            server, so the people given access to {folder} can use them as
            usual.
          </p>
        </div>
        <div className="ls-settings">
          <SettingRow
            label="Ask for a name and password"
            hint="A name and password only for the rsync server. They are not a person on this NAS."
            checked={ask}
            onChange={setAsk}
            {...(ask
              ? {}
              : {
                  warn: `Without a name and password, every computer allowed below can ${mayWords} ${folder} over rsync.`,
                })}
          />
        </div>
        {ask ? (
          <>
            <Field>
              <FieldLabel>Name</FieldLabel>
              <Input
                width="name"
                autoComplete="off"
                value={user}
                onChange={(event) => {
                  setUser(event.target.value);
                }}
              />
            </Field>
            <NewPasswordFields
              password={{
                label: change ? "Type the password again to save" : "Password",
                hint: change
                  ? "The NAS does not give it back to this page."
                  : undefined,
                value: password,
                onValueChange: setPassword,
              }}
              confirmation={{
                label: "Type it again",
                value: again,
                onValueChange: setAgain,
              }}
              revealLabels={{ show: "Show password", hide: "Hide password" }}
            />
          </>
        ) : null}
        <div className="ls-dialog-step">
          <p className="ls-dialog-step-head">Who may connect?</p>
          <ChoiceCards<Connect>
            label="Who may connect"
            name="rsyncd-connect"
            value={connectChoice}
            onChange={setConnect}
            options={[
              ...(ask
                ? [
                    {
                      value: "signIn" as const,
                      title: "Any computer with the name and password",
                      line: "The name and password decide.",
                    },
                  ]
                : []),
              {
                value: "one",
                title: "One computer",
                line: "Only the computer at 192.0.2.10 may connect.",
              },
              {
                value: "network",
                title: "Computers on one network",
                line: `Every computer on ${HOME_RANGE} may connect.`,
              },
            ]}
          />
          <p className="lzp-small lzp-muted">
            Who can use it, on the folder&apos;s page, does not apply to the
            rsync server: only these sign-ins and who may connect decide.
          </p>
        </div>
        {serverOff ? (
          <p className="lzp-small">
            The rsync server is off. Offering a folder does not turn it on.
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onClose();
              onNote(
                `${folder} will be offered as ${name} when you apply the changes. The password fields are cleared`,
              );
            }}
          >
            {change ? "Save" : "Offer folder"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
