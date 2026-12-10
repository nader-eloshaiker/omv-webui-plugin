// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Windows and Mac sharing, redesigned (docs/design/redesign-services.md 3). The status and
// the switch in the header with the cable picture beside it; the folders shared this way, second; the
// workgroup as a settings row. The switch and the workgroup are counted by one save bar, which says
// what turning sharing off cuts. Explanations wait behind the (i) (owner, 2026-12-10). Development only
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
} from "@atrium-ui/react-ui-components";
import { Ellipsis, MonitorSmartphone, Trash2 } from "lucide-react";
import { useState } from "react";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ChoiceCards } from "../forms/parts.tsx";
import {
  HOST,
  SMB_FOLDERS,
  SMB_NOT_SHARED,
  type SmbFolder,
} from "./serviceData.ts";
import {
  Answer,
  ClassicLine,
  FieldRow,
  FolderCell,
  GoRow,
  LoadingPage,
  NothingYet,
  NotRunningCard,
  Pending,
  ServiceFlow,
  ServiceHeader,
  ServiceSaveBar,
  ServiceSwitch,
  UnreadPage,
  WarnLine,
  type Note,
} from "./servicePage.tsx";
import { count, listWords } from "./words.ts";

const ABOUT =
  "Windows and Mac computers open shared folders over SMB, the file-sharing method both understand. Linux computers can use it too.";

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
        sentence="Could not read Windows and Mac sharing."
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
    service: f.pending ?? false,
    workgroup: false,
  });
  const [dialog, setDialog] = useState(f.dialog ?? false);
  const [technical, setTechnical] = useState(false);
  const folders = [...f.folders].sort((a, b) => a.name.localeCompare(b.name));
  const names = folders.map((x) => x.name);
  const host = f.host ?? HOST;
  const tooLong = host.length > 15;

  const switchChanged = now.enable !== saved.enable;
  const workgroupChanged = now.workgroup !== saved.workgroup;
  const workgroupError = WORKGROUP_RULE.test(now.workgroup)
    ? undefined
    : "Use 1 to 15 letters, digits, spaces or ! # $ % & ' ( ) - . @ ^ _ { } ~.";
  const changes = (switchChanged ? 1 : 0) + (workgroupChanged ? 1 : 0);

  // The picture follows the switch: turning it on or off shows at once, before the save.
  const notApplied = pending.service || (switchChanged && now.enable);
  const run = !now.enable
    ? "off"
    : notApplied
      ? "pending"
      : f.running
        ? "running"
        : "notRunning";

  const guests = folders.filter((x) => x.whoTone === "warning");
  let answer;
  if (!saved.enable) {
    answer = <Answer status="disabled" word="Off" />;
  } else if (pending.service) {
    answer = <Answer status={null} word="Turned on, not applied yet" />;
  } else if (!f.running) {
    answer = <Answer status="critical" word="Not running" />;
  } else if (f.tableFailed || names.length === 0) {
    answer = (
      <Answer status="ok" word="On">
        {f.tableFailed ? null : "No folder shared yet"}
      </Answer>
    );
  } else {
    answer = (
      <Answer
        status="ok"
        word="On"
        after={guests.map((g) => (
          <WarnLine key={g.name}>{g.name} opens without a password.</WarnLine>
        ))}
      >
        {count(names.length, "folder shared", "folders shared")}
      </Answer>
    );
  }

  const save = () => {
    setSaved(now);
    setPending((p) => ({
      service: p.service || (switchChanged && now.enable),
      workgroup: p.workgroup || workgroupChanged,
    }));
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
        about={ABOUT}
        picture={<ServiceFlow kind="smb" run={run} host={host} />}
      >
        {answer}
        <ServiceSwitch
          label="Sharing"
          checked={now.enable}
          changed={switchChanged}
          onChange={(enable) => {
            setNow((n) => ({ ...n, enable }));
          }}
          unavailable={
            tooLong && !now.enable ? (
              <>
                The NAS name <code className="ls-mono">{host}</code> is longer
                than 15 characters.{" "}
                <button
                  type="button"
                  className={routerLinkClass}
                  onClick={() => {
                    onNote("Opens Network in the classic interface.");
                  }}
                >
                  Change it under Network
                </button>
              </>
            ) : undefined
          }
        />
      </ServiceHeader>

      {saved.enable && !f.running && !pending.service ? (
        <NotRunningCard button="Open the service details" onNote={onNote} />
      ) : null}

      <PageSection id="smb-shared" heading="Shared with Windows and Mac">
        {f.tableFailed ? (
          <EmptyState
            variant="error"
            title="Could not read the shared folders."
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
            {null}
          </EmptyState>
        ) : folders.length === 0 ? (
          <NothingYet title="No folder shared yet." action={add} />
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
            <GoRow
              icon={<MonitorSmartphone className="size-5" />}
              link="Who is connected now"
              onNote={onNote}
            />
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
              help="Windows computers list the computers of one workgroup together. Use the same one as your Windows computers. Most networks use WORKGROUP."
              width="address"
              value={now.workgroup}
              error={workgroupError}
              onChange={(workgroup) => {
                setNow((n) => ({ ...n, workgroup }));
              }}
            />
          </div>
          <ClassicLine
            link="More settings in the classic interface"
            href="/#/services/smb/settings"
          />
        </div>
      </PageSection>

      <ServiceSaveBar
        count={changes}
        words={[
          switchChanged
            ? `Windows and Mac sharing turned ${now.enable ? "on" : "off"}`
            : "",
          workgroupChanged ? "the workgroup" : "",
        ]
          .filter(Boolean)
          .join(", ")}
        cuts={
          switchChanged && !now.enable && names.length > 0
            ? [
                {
                  id: "off",
                  text: `${listWords(names)} can no longer be opened from Windows or Mac computers. The files stay.`,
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
          <DialogTitle>Share a folder</DialogTitle>
          <DialogDescription>Next, choose who may open it.</DialogDescription>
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
