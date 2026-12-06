// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Windows and Mac sharing, redesigned (docs/design/redesign-services.md 3). The answer and
// the door switch in the header with the door picture beside it; the folders shared this way as the
// page's reason, second; the workgroup as a settings row; who is connected now. The switch and the
// workgroup are counted by one save bar, which says what turning the door off cuts. Development only
// (UI-11): every button only changes this page's state, shows a note or opens its dialog; nothing is
// read or written (UI-4).
import {
  Button,
  CopyButton,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Page,
  PageSection,
  PairStack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Ellipsis, MonitorSmartphone, Trash2 } from "lucide-react";
import { useState } from "react";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ChoiceCards } from "../forms/parts.tsx";
import {
  HOST,
  SMB_FOLDERS,
  SMB_ITEMS,
  SMB_NOT_SHARED,
  smbDoor,
  type SmbFolder,
} from "./serviceData.ts";
import {
  Answer,
  ClassicLine,
  DoorPlate,
  DoorSwitch,
  FieldRow,
  FolderCell,
  GoRow,
  HeaderFoot,
  LoadingPage,
  NothingYet,
  NotRunningCard,
  Pending,
  ServiceHeader,
  ServiceSaveBar,
  UnreadPage,
  WarnLine,
  WhatIs,
  type Note,
} from "./servicePage.tsx";
import { count, listWords } from "./words.ts";

const NAME = "Windows and Mac sharing";
const TERM = "SMB";

interface Settings {
  enable: boolean;
  workgroup: string;
}

interface Fixture {
  saved: Settings;
  running: boolean;
  folders: readonly SmbFolder[];
  edited?: Partial<Settings>;
  pending?: boolean;
  host?: string;
  tableFailed?: boolean;
  dialog?: boolean;
}

const ON: Settings = { enable: true, workgroup: "WORKGROUP" };
const OFF: Settings = { enable: false, workgroup: "WORKGROUP" };
const base: Fixture = { saved: ON, running: true, folders: SMB_FOLDERS };

const FIXTURES: Record<string, Fixture> = {
  running: base,
  off: { ...base, saved: OFF, running: false },
  "not-running": { ...base, running: false },
  nothing: { ...base, folders: [] },
  changes: { ...base, edited: { enable: false, workgroup: "HOME" } },
  pending: { ...base, running: false, pending: true },
  share: { ...base, dialog: true },
  "long-name": {
    ...base,
    saved: OFF,
    running: false,
    host: "nas-living-room-1",
  },
  "table-failed": { ...base, tableFailed: true },
};

const WORKGROUP_RULE = /^[A-Za-z0-9 !#$%&'()\-.@^_{}~]{1,15}$/;

export function SmbLab({ state, onNote }: { state: string; onNote: Note }) {
  if (state === "loading") {
    return (
      <LoadingPage
        icon="service-smb"
        name={NAME}
        term={TERM}
        loading="Loading Windows and Mac sharing…"
        columns={4}
      />
    );
  }
  if (state === "unread") {
    return (
      <UnreadPage
        icon="service-smb"
        name={NAME}
        term={TERM}
        sentence="Could not read whether Windows and Mac sharing is on."
        onNote={onNote}
      />
    );
  }
  return <SmbPage f={FIXTURES[state] ?? base} onNote={onNote} />;
}

function SmbPage({ f, onNote }: { f: Fixture; onNote: Note }) {
  const [saved, setSaved] = useState<Settings>(f.saved);
  const [now, setNow] = useState<Settings>({ ...f.saved, ...f.edited });
  const [pending, setPending] = useState({
    door: f.pending ?? false,
    workgroup: false,
  });
  const [light, setLight] = useState(0);
  const [dialog, setDialog] = useState(f.dialog ?? false);
  const [technical, setTechnical] = useState(false);
  const folders = [...f.folders].sort((a, b) => a.name.localeCompare(b.name));
  const names = folders.map((x) => x.name);
  const host = f.host ?? HOST;
  const tooLong = host.length > 15;

  const doorChanged = now.enable !== saved.enable;
  const workgroupChanged = now.workgroup !== saved.workgroup;
  const workgroupError = WORKGROUP_RULE.test(now.workgroup)
    ? undefined
    : "Use 1 to 15 letters, digits, spaces or ! # $ % & ' ( ) - . @ ^ _ { } ~.";
  const changes = (doorChanged ? 1 : 0) + (workgroupChanged ? 1 : 0);

  // The picture follows the switch: turning it draws or retracts the line before the save.
  const notApplied = pending.door || (doorChanged && now.enable);
  const doorState = !now.enable
    ? "off"
    : f.running || notApplied
      ? "running"
      : "notRunning";
  const picture = {
    ...smbDoor(doorState, f.tableFailed ? [] : SMB_ITEMS),
    ...(notApplied && now.enable
      ? { pending: true, stateWord: "Not applied yet" }
      : {}),
    ...(f.tableFailed ? { emptyWord: "Could not be read" } : {}),
    light,
  };

  const guests = folders.filter((x) => x.whoTone === "warning");
  let answer;
  if (!saved.enable) {
    answer = (
      <Answer
        status="disabled"
        word="Off"
        after={
          names.length > 0 ? (
            <p className="lzp-small lzp-muted">
              {count(names.length, "folder is", "folders are")} set up for it:{" "}
              {listWords(names)}.
            </p>
          ) : null
        }
      >
        No shared folder can be opened from Windows or Mac computers.
      </Answer>
    );
  } else if (pending.door) {
    answer = (
      <Answer status={null} word="Turned on.">
        It starts when you apply the pending changes.
      </Answer>
    );
  } else if (!f.running) {
    answer = (
      <Answer status="critical" word="Critical">
        On, but not running. Windows and Mac computers cannot open any shared
        folder.
      </Answer>
    );
  } else if (f.tableFailed) {
    answer = (
      <Answer status="ok" word="OK">
        It is on. Which folders it shares could not be read.
      </Answer>
    );
  } else if (names.length === 0) {
    answer = (
      <Answer status="ok" word="OK">
        It is on, but no folder is shared this way yet.
      </Answer>
    );
  } else {
    answer = (
      <Answer
        status="ok"
        word="OK"
        after={guests.map((g) => (
          <WarnLine key={g.name}>
            Anyone on your network can open {g.name}, without a password.
          </WarnLine>
        ))}
      >
        Windows and Mac computers can open{" "}
        {count(names.length, "shared folder", "shared folders")}:{" "}
        {listWords(names)}.
      </Answer>
    );
  }

  const save = () => {
    setSaved(now);
    setPending((p) => ({
      door: p.door || (doorChanged && now.enable),
      workgroup: p.workgroup || workgroupChanged,
    }));
    if (doorChanged && now.enable) {
      setLight((n) => n + 1);
    }
    onNote(
      "Saved. The page wrote Windows and Mac sharing's settings (SMB.setSettings, read-change-write), then showed the band",
    );
  };

  const add = (
    <Button
      variant="primary"
      onClick={() => {
        setDialog(true);
      }}
    >
      <Icon name="shared-folder" mark="create" size={16} />
      Share a folder…
    </Button>
  );

  return (
    <Page className="max-w-5xl">
      <ServiceHeader
        icon="service-smb"
        name={NAME}
        term={TERM}
        picture={<DoorPlate {...picture} />}
      >
        {answer}
        <DoorSwitch
          label="Share folders with Windows and Mac computers"
          checked={now.enable}
          changed={doorChanged}
          onChange={(enable) => {
            setNow((n) => ({ ...n, enable }));
          }}
          line={
            now.enable
              ? "When it is off, no folder can be opened from Windows or Mac computers."
              : names.length > 0
                ? `When it is on, the ${count(names.length, "folder", "folders")} below can be opened again.`
                : "When it is on, Windows and Mac computers can open the folders you share with them."
          }
          unavailable={
            tooLong && !now.enable ? (
              <>
                Windows and Mac sharing needs a NAS name of 15 characters or
                fewer. This NAS is called{" "}
                <code className="ls-mono">{host}</code> ({host.length}{" "}
                characters).{" "}
                <button
                  type="button"
                  className={routerLinkClass}
                  onClick={() => {
                    onNote("Opens Network in the classic interface.");
                  }}
                >
                  Change its name under Network in the classic interface
                </button>
              </>
            ) : undefined
          }
        />
        <HeaderFoot
          what="Windows and Mac sharing"
          onNote={onNote}
          jumps={[
            ["smb-shared", "Shared with Windows and Mac"],
            ["smb-settings", "Settings"],
            ["smb-connected", "Connected now"],
          ]}
        />
        <WhatIs question="What is Windows and Mac sharing?">
          <p>
            Windows and Mac computers reach shared folders over SMB, the
            file-sharing method both understand. Linux computers can use it too.
          </p>
        </WhatIs>
      </ServiceHeader>

      {saved.enable && !f.running && !pending.door ? (
        <NotRunningCard
          sentence="Windows and Mac computers cannot open any shared folder until it runs. The NAS's service details may say why."
          button="Open the SMB service details"
          onNote={onNote}
        />
      ) : null}

      <PageSection id="smb-shared" heading="Shared with Windows and Mac">
        {f.tableFailed ? (
          <EmptyState
            variant="error"
            title="Could not read the folders shared with Windows and Mac computers."
            serverMessage={{
              label: "The server said",
              text: "Failed to execute XPath query '//system/shares/sharedfolder[uuid='00000000-0000-4000-8000-000000000004']'.",
            }}
            action={
              <Button
                variant="neutral"
                onClick={() => {
                  onNote("Reads the shared folders again.");
                }}
              >
                Try again
              </Button>
            }
          >
            Windows and Mac sharing itself is not changed; the switch above
            still works.
          </EmptyState>
        ) : folders.length === 0 ? (
          <NothingYet
            title={
              now.enable
                ? "No folder is shared with Windows and Mac computers yet."
                : "Windows and Mac sharing is off, and no folder is shared with Windows and Mac computers yet."
            }
            line="Choose a folder and say who may open it."
            action={add}
          />
        ) : (
          <PairStack>
            <TableToolbar aria-label="Shared folders" className="lg-toolbar">
              {add}
              <label className="ls-tech">
                <Switch checked={technical} onCheckedChange={setTechnical} />
                Technical columns
              </label>
            </TableToolbar>
            <Table
              aria-label="Shared with Windows and Mac"
              frameLabel="Shared with Windows and Mac"
            >
              <TableHeader>
                <TableRow>
                  <TableHead>Folder</TableHead>
                  <TableHead>Who can open it</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Recycle bin</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {folders.map((folder) => (
                  <SmbRow
                    key={folder.name}
                    folder={folder}
                    technical={technical}
                    onNote={onNote}
                  />
                ))}
              </TableBody>
            </Table>
          </PairStack>
        )}
      </PageSection>

      <PageSection
        id="smb-settings"
        heading={<>Settings{pending.workgroup ? <Pending /> : null}</>}
      >
        <div className="ls-section-body">
          <div className="ls-settings">
            <FieldRow
              label="Workgroup"
              help="The name Windows computers use to group computers on a network. Most networks use WORKGROUP."
              hint="Use the same workgroup as your Windows computers. Changing it does not stop shared folders working; some computers may take a while to list the NAS under the new one."
              width="address"
              value={now.workgroup}
              error={workgroupError}
              onChange={(workgroup) => {
                setNow((n) => ({ ...n, workgroup }));
              }}
            />
          </div>
          <ClassicLine
            line="Home folders, protocol versions and other options are in the classic interface."
            link="SMB/CIFS settings in the classic interface"
            href="/#/services/smb/settings"
          />
        </div>
      </PageSection>

      <PageSection id="smb-connected" heading="Connected now">
        <GoRow
          icon={<MonitorSmartphone className="size-5" />}
          link="See which computers are connected now"
          onNote={onNote}
        />
      </PageSection>

      <ServiceSaveBar
        count={changes}
        words={[
          doorChanged
            ? `Windows and Mac sharing turned ${now.enable ? "on" : "off"}`
            : "",
          workgroupChanged ? "the workgroup" : "",
        ]
          .filter(Boolean)
          .join(", ")}
        cuts={
          doorChanged && !now.enable && names.length > 0
            ? [
                {
                  id: "off",
                  text: `Turns off Windows and Mac sharing. ${listWords(names)} can no longer be opened from Windows or Mac computers. The files stay.`,
                },
              ]
            : []
        }
        writes={[{ what: "Windows and Mac sharing's settings" }]}
        onDiscard={() => {
          setNow(saved);
        }}
        onSaved={save}
      />

      <ShareDialog open={dialog} onOpenChange={setDialog} onNote={onNote} />
    </Page>
  );
}

function SmbRow({
  folder,
  technical,
  onNote,
}: {
  folder: SmbFolder;
  technical: boolean;
  onNote: Note;
}) {
  const windows = `\\\\${HOST}\\${folder.name}`;
  const mac = `smb://${HOST}/${folder.name}`;
  return (
    <TableRow className="lzp-row">
      <TableCell narrow="title">
        <FolderCell name={folder.name} line={folder.line} onNote={onNote} />
      </TableCell>
      <TableCell label="Who can open it">
        {folder.whoTone === "warning" ? (
          <span className="ls-warn-word">{folder.who}</span>
        ) : (
          folder.who
        )}
      </TableCell>
      <TableCell label="Address">
        <span className="ls-address-stack">
          <Address
            text={windows}
            label={`Copy the Windows address of ${folder.name}`}
          />
          {technical ? (
            <span className="ls-address-mac">
              <Address
                text={mac}
                label={`Copy the Mac address of ${folder.name}`}
              />
            </span>
          ) : null}
        </span>
      </TableCell>
      <TableCell
        label="Recycle bin"
        narrow={folder.recycle ? "line" : "hidden"}
      >
        {folder.recycle ?? <span className="sr-only">Off</span>}
      </TableCell>
      <TableCell className="lg-end">
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="plain"
                size="icon-sm"
                aria-label={`More for ${folder.name}`}
              />
            }
          >
            <Ellipsis aria-hidden="true" />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem
              onClick={() => {
                onNote(`Opens the shared folder ${folder.name}.`);
              }}
            >
              <Icon name="shared-folder" size={16} motion="none" />
              Open
            </MenuItem>
            <MenuItem
              onClick={() => {
                onNote(`Copies ${windows}.`);
              }}
            >
              Copy the Windows address
            </MenuItem>
            <MenuItem
              onClick={() => {
                onNote(`Copies ${mac}.`);
              }}
            >
              Copy the Mac address
            </MenuItem>
            {folder.recycle ? (
              <>
                <MenuSeparator />
                <MenuItem
                  onClick={() => {
                    onNote(
                      `Opens ${folder.name} at its recycle bin, where it is emptied.`,
                    );
                  }}
                >
                  <Trash2 aria-hidden="true" />
                  Empty the recycle bin…
                </MenuItem>
              </>
            ) : null}
          </MenuContent>
        </Menu>
      </TableCell>
    </TableRow>
  );
}

export function Address({ text, label }: { text: string; label: string }) {
  return (
    <span className="ls-address">
      <code>{text}</code>
      <CopyButton
        text={text}
        label={label}
        copiedLabel="Copied"
        selectedLabel="Selected. Press Ctrl+C to copy."
        size="icon-sm"
      />
    </span>
  );
}

/** "Share a folder…" (3): the folders not yet shared this way, as choice rows with their storage. */
function ShareDialog({
  open,
  onOpenChange,
  onNote,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNote: Note;
}) {
  const [folder, setFolder] = useState<string>(SMB_NOT_SHARED[0].name);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ls-dialog">
        <DialogHeader>
          <DialogTitle>
            Share a folder with Windows and Mac computers
          </DialogTitle>
          <DialogDescription>
            Choose the folder. Its page opens at Windows and Mac with sharing
            turned on as a change, so you can say who may open it before you
            save.
          </DialogDescription>
        </DialogHeader>
        <ChoiceCards<string>
          label="Folder to share"
          name="smb-folder"
          value={folder}
          onChange={setFolder}
          options={SMB_NOT_SHARED.map((x) => ({
            value: x.name,
            title: x.name,
            line: x.storage,
          }))}
        />
        <DialogFooter>
          <Button
            variant="neutral"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onOpenChange(false);
              onNote(
                `Opens ${folder} at Windows and Mac, the switch on as a change, handed over in memory, not in the address`,
              );
            }}
          >
            Open {folder}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
