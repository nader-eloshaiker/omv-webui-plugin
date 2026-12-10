// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the rsync server, redesigned (docs/design/redesign-services.md 5). The status, "Not
// encrypted" and the switch in the header with the cable picture beside them; the folders offered,
// second, a folder without a password warned in the status and in its row. What the rsync server is
// waits behind the (i) (owner, 2026-12-10). The save bar counts the switch only: offering, changing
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
  Explain,
  Field,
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
} from "@atrium-ui/react-ui-components";
import { Ellipsis, LockKeyhole, TriangleAlert } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { ChoiceCards } from "../forms/parts.tsx";
import {
  HOME_RANGE,
  HOST,
  RSYNC_MODULES,
  RSYNC_NOT_OFFERED,
  type RsyncModule,
} from "./serviceData.ts";
import {
  Answer,
  ClassicLine,
  FolderCell,
  type Note,
  NothingYet,
  ServiceFlow,
  ServiceHeader,
  ServiceSaveBar,
  ServiceSwitch,
  SwitchRow,
  WarnLine,
} from "./servicePage.tsx";
import { Address } from "./SmbLab.tsx";
import { count, listWords } from "./words.ts";

const ABOUT =
  "Other computers copy files to and from this NAS with rsync, for example another NAS that keeps its copies here. It listens on port 873. To copy encrypted, use SSH instead.";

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
  const [dialog, setDialog] = useState<Dialogs>(f.dialog ?? null);

  // Problems first (a folder without a password), then by name.
  const modules = [...f.modules].sort(
    (a, b) =>
      Number(a.signIn !== null) - Number(b.signIn !== null) ||
      a.name.localeCompare(b.name),
  );
  const names = [...f.modules].map((m) => m.name).sort();
  const open = modules.filter((m) => m.signIn === null);
  const enableChanged = enable !== saved;

  // The picture follows the switch: turning it on or off shows at once, before the save.
  const notApplied = pending || (enableChanged && enable);
  const run = !enable ? "off" : notApplied ? "pending" : "running";

  const notEncrypted = (
    <WarnLine plain icon={<OpenLockGlyph />}>
      Not encrypted. Use it only on a network you trust.
    </WarnLine>
  );

  let answer: ReactNode;
  if (!saved) {
    answer = <Answer status="disabled" word="Off" />;
  } else if (pending) {
    answer = (
      <Answer
        status={null}
        word="Turned on, not applied yet"
        after={notEncrypted}
      />
    );
  } else if (names.length === 0) {
    answer = (
      <Answer status="ok" word="On" after={notEncrypted}>
        No folder offered yet
      </Answer>
    );
  } else {
    answer = (
      <Answer
        status="ok"
        word="On"
        after={
          <>
            {open.map((m) => (
              <WarnLine key={m.name}>
                {m.name} opens without a password.
              </WarnLine>
            ))}
            {notEncrypted}
          </>
        }
      >
        {count(names.length, "folder offered", "folders offered")}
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
        about={ABOUT}
        picture={<ServiceFlow kind="rsync" run={run} />}
      >
        {answer}
        <ServiceSwitch
          label="Server"
          checked={enable}
          changed={enableChanged}
          onChange={setEnable}
        />
      </ServiceHeader>

      <PageSection id="rsyncd-offered" heading="Folders offered">
        {modules.length === 0 ? (
          <NothingYet title="No folder offered yet." action={offer} />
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
                          {m.signIn}
                        </span>
                      ) : (
                        <span className="ls-warn-word">
                          <TriangleAlert
                            aria-hidden="true"
                            className="size-4"
                          />
                          No password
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
          link="Settings in the classic interface"
          href="/#/services/rsync/server/settings"
        />
      </PageSection>

      <ServiceSaveBar
        count={enableChanged ? 1 : 0}
        words={`The rsync server turned ${enable ? "on" : "off"}`}
        cuts={
          !enable && names.length > 0
            ? [
                {
                  id: "off",
                  text: `Other computers can no longer copy to or from ${listWords(names)}. Their copy jobs fail until it is on again. The files stay.`,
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
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setDialog(null);
            }
          }}
          className="lzp-dialog"
          variant="destructive"
          title={`Stop offering ${dialog.folder}?`}
          description={
            <>
              Once applied, other computers cannot reach{" "}
              <code className="ls-mono">{address(dialog.folder)}</code> and
              their copy jobs fail. The files stay on the NAS.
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

/** A step of the dialog: its heading, an (i) when it needs one, then its choice. */
function Step({
  head,
  tip,
  children,
}: {
  head: string;
  tip?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="ls-dialog-step">
      <p className="ls-dialog-step-head ls-tip-label">
        <span id={id}>{head}</span>
        {tip ? <Explain nameId={id}>{tip}</Explain> : null}
      </p>
      {children}
    </div>
  );
}

/**
 * "Offer a folder…" and "Change…" (services 10, recomposed): the folder as choice rows, "Other
 * computers may" as two cards, "Name and password" as a switch with its fields, who may connect as
 * cards. It writes when its button is pressed; the password is cleared on close (UI-6).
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
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <DialogContent className="ls-dialog">
        <DialogHeader>
          <DialogTitle>
            {change ? `Change ${change.name}` : "Offer a folder"}
          </DialogTitle>
          <DialogDescription>
            <code className="ls-mono">{address(name || "…")}</code>
          </DialogDescription>
        </DialogHeader>
        {serverOff ? (
          <p className="lzp-small">
            The rsync server is off. This does not turn it on.
          </p>
        ) : null}
        {change ? null : (
          <Step head="Folder">
            <ChoiceCards<string>
              label="Folder"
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
          </Step>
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
        </Field>
        <Step
          head="Other computers may"
          tip={`Files copied in belong to the NAS's account for the rsync server, so the people given access to ${folder} can use them as usual.`}
        >
          <ChoiceCards<"from" | "both">
            label="Other computers may"
            name="rsyncd-may"
            value={may}
            onChange={setMay}
            options={[
              {
                value: "from",
                title: "Copy from it",
                line: "Read and copy its files",
              },
              {
                value: "both",
                title: "Copy to and from it",
                line: `Also change and delete files in ${folder}`,
              },
            ]}
          />
        </Step>
        <div className="ls-settings">
          <SwitchRow
            label="Name and password"
            tip="A name and password only for the rsync server. They are not a person on this NAS."
            checked={ask}
            onChange={setAsk}
            warn={
              ask
                ? undefined
                : `Every computer allowed below can ${mayWords} ${folder} without a password.`
            }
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
        <Step
          head="Who may connect"
          tip="Who can use the folder, on its own page, does not apply here. Only this sign-in and who may connect decide."
        >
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
                      line: "The sign-in decides",
                    },
                  ]
                : []),
              {
                value: "one",
                title: "One computer",
                line: "192.0.2.10",
              },
              {
                value: "network",
                title: "Computers on one network",
                line: HOME_RANGE,
              },
            ]}
          />
        </Step>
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
