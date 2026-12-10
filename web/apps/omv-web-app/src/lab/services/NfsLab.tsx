// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Linux sharing, redesigned (docs/design/redesign-services.md 4). The status and the switch
// in the header with the cable picture beside them; the folders shared this way grouped by folder,
// each entry with its reach glyph, its access a segmented control and Remove a change in the save bar;
// "Share a folder…" adds an entry as a new row. What NFS is, and that it asks for no password, wait
// behind the (i) (owner, 2026-12-10); a folder any computer can open stays in view. Development only
// (UI-11): every button only changes this page's state, shows a note or opens its dialog; nothing is
// read or written (UI-4).
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Explain,
  Icon,
  Page,
  PageSection,
  SegmentedChoice,
} from "@atrium-ui/react-ui-components";
import { Network, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ChoiceCards } from "../forms/parts.tsx";
import {
  HOME_RANGE,
  HOST,
  NFS_FOLDERS,
  NFS_NOT_SHARED,
  type NfsEntry,
  type Reach,
} from "./serviceData.ts";
import {
  Answer,
  ClassicLine,
  FolderCell,
  GoRow,
  type Note,
  NothingYet,
  NotRunningCard,
  Pending,
  ServiceFlow,
  ServiceHeader,
  ServiceSaveBar,
  ServiceSwitch,
  WarnLine,
} from "./servicePage.tsx";
import { Address } from "./SmbLab.tsx";
import { count, listWords } from "./words.ts";

const NAME = "Linux sharing";

const ABOUT =
  "Linux computers and some media players open shared folders over NFS. NFS asks for no password: it lets computers in by their network address, so let in only computers you trust.";

interface Row {
  folder: string;
  entry: NfsEntry;
  removed?: boolean;
  added?: boolean;
}

interface Fixture {
  enable: boolean;
  running: boolean;
  rows: readonly Row[];
  /** Changes already made when the page opens: entries removed. */
  removed?: readonly string[];
  noVersion?: boolean;
  dialog?: boolean;
}

const ALL_ROWS: readonly Row[] = NFS_FOLDERS.flatMap((f) =>
  f.entries.map((entry) => ({ folder: f.name, entry })),
);

const base: Fixture = { enable: true, running: true, rows: ALL_ROWS };

const FIXTURES: Record<string, Fixture> = {
  on: base,
  share: { ...base, dialog: true },
  removed: { ...base, removed: ["m1"] },
  off: { ...base, enable: false, running: false },
  "no-version": { ...base, enable: false, running: false, noVersion: true },
  nothing: { ...base, rows: [] },
};

const FOLDER_LINE: Record<string, string> = Object.fromEntries(
  NFS_FOLDERS.map((f) => [f.name, f.line]),
);

/** Who an entry lets in, in words (services 0.4). */
function whoWords(e: NfsEntry): string {
  switch (e.reach) {
    case "one":
      return `Only ${e.who}`;
    case "network":
      return `Computers on ${e.who}`;
    case "any":
      return "Any computer";
    default:
      return e.who;
  }
}

/** Who an entry lets in, as the object of "Stops letting … open". */
function whoObject(e: NfsEntry): string {
  switch (e.reach) {
    case "one":
      return `the computer at ${e.who}`;
    case "network":
      return `computers on ${e.who}`;
    case "any":
      return "any computer";
    default:
      return e.who;
  }
}

/** The NFS reach glyph (rethink 5.5): one screen, a bracket of screens, screens fading past it. */
function ReachGlyph({ reach }: { reach: Reach }) {
  const screen = (x: number, o = 1) => (
    <g key={x} opacity={o}>
      <rect x={x} y={6} width={9} height={7} rx={1.5} />
      <path d={`M ${String(x + 2.5)} 16 H ${String(x + 6.5)}`} />
    </g>
  );
  return (
    <svg
      viewBox="0 0 44 22"
      width={44}
      height={22}
      className="ls-nfs-glyph"
      data-tone={reach === "any" ? "warning" : undefined}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
    >
      {reach === "one" ? screen(17) : null}
      {reach === "network" || reach === "classic" ? (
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

export function NfsLab({ state, onNote }: { state: string; onNote: Note }) {
  const f = FIXTURES[state] ?? base;
  const [savedEnable, setSavedEnable] = useState(f.enable);
  const [enable, setEnable] = useState(f.enable);
  const [saved, setSaved] = useState<readonly Row[]>(f.rows);
  const [rows, setRows] = useState<readonly Row[]>(
    f.rows.map((r) =>
      f.removed?.includes(r.entry.id) ? { ...r, removed: true } : r,
    ),
  );
  const [pending, setPending] = useState({ enable: false, rows: false });
  const [dialog, setDialog] = useState(f.dialog ?? false);

  const savedFolders = [...new Set(saved.map((r) => r.folder))].sort();
  const anyWide = [
    ...new Set(
      saved.filter((r) => r.entry.reach === "any").map((r) => r.folder),
    ),
  ];

  // What changed, entry by entry.
  const enableChanged = enable !== savedEnable;
  const savedById = new Map(saved.map((r) => [r.entry.id, r]));
  const lines: { id: string; text: string }[] = [];
  for (const r of rows) {
    const before = savedById.get(r.entry.id);
    if (r.added) {
      lines.push({
        id: r.entry.id,
        text: `Lets ${whoObject(r.entry)} open ${r.folder}.`,
      });
    } else if (r.removed) {
      const last = !rows.some(
        (o) => o.folder === r.folder && !o.removed && o !== r,
      );
      lines.push({
        id: r.entry.id,
        text: `Stops letting ${whoObject(r.entry)} open ${r.folder}.${
          last ? ` ${r.folder} is then not shared with Linux at all.` : ""
        }`,
      });
    } else if (before && before.entry.rw !== r.entry.rw) {
      lines.push({
        id: r.entry.id,
        text: `${whoObject(r.entry)} may ${r.entry.rw ? "read and change" : "only read"} ${r.folder}.`.replace(
          /^./,
          (c) => c.toUpperCase(),
        ),
      });
    }
  }
  const changes = (enableChanged ? 1 : 0) + lines.length;

  // The picture follows the switch: turning it on or off shows at once, before the save.
  const notApplied = pending.enable || (enableChanged && enable);
  const run = !enable
    ? "off"
    : notApplied
      ? "pending"
      : f.running
        ? "running"
        : "notRunning";

  let answer: ReactNode;
  if (!savedEnable) {
    answer = <Answer status="disabled" word="Off" />;
  } else if (pending.enable) {
    answer = <Answer status={null} word="Turned on, not applied yet" />;
  } else if (!f.running) {
    answer = <Answer status="critical" word="Not running" />;
  } else if (savedFolders.length === 0) {
    answer = (
      <Answer status="ok" word="On">
        No folder shared yet
      </Answer>
    );
  } else {
    answer = (
      <Answer
        status="ok"
        word="On"
        after={
          anyWide.length > 0 ? (
            <WarnLine>Any computer can open {listWords(anyWide)}.</WarnLine>
          ) : null
        }
      >
        {count(savedFolders.length, "folder shared", "folders shared")}
      </Answer>
    );
  }

  const save = () => {
    setSavedEnable(enable);
    const kept = rows
      .filter((r) => !r.removed)
      .map((r) => ({ folder: r.folder, entry: r.entry }));
    setSaved(kept);
    setRows(kept);
    setPending((p) => ({
      enable: p.enable || (enableChanged && enable),
      rows: p.rows || lines.length > 0,
    }));
    onNote(
      "Saved. The page wrote Linux sharing's settings, then each entry (NFS.setShare or NFS.deleteShare, each read-change-write), in that order",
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
        icon="service-nfs"
        name={NAME}
        term="NFS"
        about={ABOUT}
        picture={<ServiceFlow kind="nfs" run={run} />}
      >
        {answer}
        <ServiceSwitch
          label="Sharing"
          checked={enable}
          changed={enableChanged}
          onChange={setEnable}
          unavailable={
            f.noVersion ? (
              <>
                No NFS version is chosen.{" "}
                <button
                  type="button"
                  className={routerLinkClass}
                  onClick={() => {
                    onNote("Opens the NFS settings in the classic interface.");
                  }}
                >
                  Choose one in the classic interface
                </button>
              </>
            ) : undefined
          }
        />
      </ServiceHeader>

      {savedEnable && !f.running && !pending.enable ? (
        <NotRunningCard button="Open the service details" onNote={onNote} />
      ) : null}

      <PageSection
        id="nfs-shared"
        heading={
          <>
            Shared with Linux
            {pending.rows ? <Pending /> : null}
          </>
        }
      >
        {rows.length === 0 ? (
          <NothingYet title="No folder shared yet." action={add} />
        ) : (
          <div className="ls-section-body">
            <div>{add}</div>
            <div className="ls-nfs">
              {[...new Set(rows.map((r) => r.folder))]
                .sort((a, b) => a.localeCompare(b))
                .map((folder) => (
                  <NfsFolderRows
                    key={folder}
                    folder={folder}
                    rows={rows.filter((r) => r.folder === folder)}
                    onNote={onNote}
                    onChange={(id, patch) => {
                      setRows((all) =>
                        all.flatMap((r) => {
                          if (r.entry.id !== id) {
                            return [r];
                          }
                          // A new entry removed before it is saved simply goes.
                          if (patch.removed && r.added) {
                            return [];
                          }
                          return [
                            {
                              ...r,
                              removed: patch.removed ?? r.removed,
                              entry: { ...r.entry, ...patch.entry },
                            },
                          ];
                        }),
                      );
                    }}
                  />
                ))}
            </div>
            <GoRow
              icon={<Network className="size-5" />}
              link="What is shared now"
              onNote={onNote}
            />
          </div>
        )}
      </PageSection>

      <PageSection id="nfs-settings" heading="Settings">
        <div className="ls-section-body">
          <div className="ls-settings">
            <p className="ls-statement">
              <span className="ls-statement-label">NFS versions</span>
              {f.noVersion ? (
                <span className="ls-warn-word">
                  <TriangleAlert aria-hidden="true" className="size-4" />
                  None
                </span>
              ) : (
                <span className="lzp-muted">
                  NFSv3, NFSv4, NFSv4.1, NFSv4.2
                </span>
              )}
            </p>
          </div>
          <ClassicLine
            link="More settings in the classic interface"
            href="/#/services/nfs/settings"
          />
        </div>
      </PageSection>

      <ServiceSaveBar
        count={changes}
        words={listWords(
          [
            enableChanged
              ? `Linux sharing turned ${enable ? "on" : "off"}`
              : "",
            lines.length > 0
              ? count(lines.length, "entry", "entries") + " changed"
              : "",
          ].filter(Boolean),
        )}
        cuts={[
          ...(enableChanged && !enable && savedFolders.length > 0
            ? [
                {
                  id: "off",
                  text: `${listWords(savedFolders)} can no longer be opened from Linux computers. The files stay.`,
                },
                {
                  id: "off-close",
                  text: "Close the files open on those computers first, or they may stop responding.",
                },
              ]
            : []),
          ...lines,
        ]}
        writes={[
          ...(enableChanged ? [{ what: "Linux sharing's settings" }] : []),
          ...lines.map((l) => ({ what: `the entry: ${l.text}` })),
        ]}
        onDiscard={() => {
          setEnable(savedEnable);
          setRows(saved);
        }}
        onSaved={save}
      />

      <ShareDialog
        open={dialog}
        onOpenChange={setDialog}
        onAdd={(row) => {
          setRows((all) => [...all, row]);
          onNote(
            `Adds ${row.folder} as a new row, counted by the save bar. The checks run again before the write`,
          );
        }}
      />
    </Page>
  );
}

function NfsFolderRows({
  folder,
  rows,
  onChange,
  onNote,
}: {
  folder: string;
  rows: readonly Row[];
  onChange: (
    id: string,
    patch: { removed?: boolean; entry?: Partial<NfsEntry> },
  ) => void;
  onNote: Note;
}) {
  return (
    <>
      <div className="ls-nfs-folder">
        <FolderCell
          name={folder}
          line={FOLDER_LINE[folder] ?? "On Data drive"}
          onNote={onNote}
        />
        <span className="ls-nfs-addresses">
          <Address
            text={`${HOST}:/export/${folder}`}
            label={`Copy the NFS address of ${folder}`}
          />
          <span className="ls-address">
            <span className="lzp-muted">NFSv4</span>
            <Address
              text={`${HOST}:/${folder}`}
              label={`Copy the NFSv4 address of ${folder}`}
            />
          </span>
        </span>
      </div>
      {rows.map((r) => (
        <div
          key={r.entry.id}
          className="ls-nfs-entry"
          data-removed={r.removed || undefined}
          data-pending={r.added || undefined}
        >
          <ReachGlyph reach={r.entry.reach} />
          <span className="ls-nfs-words">
            <span
              className="ls-nfs-who"
              data-tone={r.entry.reach === "any" ? "warning" : undefined}
            >
              {r.entry.reach === "any" ? (
                <span className="ls-warn-word">
                  <TriangleAlert aria-hidden="true" className="size-4" />
                  Any computer
                </span>
              ) : r.entry.reach === "classic" ? (
                <code className="ls-mono">{r.entry.who}</code>
              ) : (
                whoWords(r.entry)
              )}
            </span>
            {r.added ? (
              <span className="ls-removed-word">New, not saved yet</span>
            ) : null}
            {r.removed ? (
              <span className="ls-removed-word">
                Removed when you save{" "}
                <button
                  type="button"
                  className={routerLinkClass}
                  onClick={() => {
                    onChange(r.entry.id, { removed: false });
                  }}
                >
                  Keep it
                </button>
              </span>
            ) : null}
            {r.entry.rootSquashOff && !r.removed ? (
              <WarnLine>
                Their administrator can change every file in {folder}.{" "}
                <Explain label="More about this warning">
                  This entry has no_root_squash, set in the classic interface.
                  The administrator of a computer it lets in acts as this
                  NAS&apos;s administrator on these files, whatever their
                  permissions.
                </Explain>
              </WarnLine>
            ) : null}
            {r.entry.options && !r.removed ? (
              <span className="lzp-small lzp-muted">
                Options <code className="ls-mono">{r.entry.options}</code>
              </span>
            ) : null}
          </span>
          {r.removed ? (
            <span />
          ) : (
            <span className="ls-nfs-controls">
              <SegmentedChoice
                size="sm"
                aria-label={`What ${whoWords(r.entry)} may do in ${folder}`}
                options={[
                  { value: "rw", label: "Read and change" },
                  { value: "ro", label: "Read only" },
                ]}
                value={r.entry.rw ? "rw" : "ro"}
                onValueChange={(v) => {
                  onChange(r.entry.id, { entry: { rw: v === "rw" } });
                }}
              />
              <Button
                variant="neutral"
                size="sm"
                onClick={() => {
                  onChange(r.entry.id, { removed: true });
                }}
              >
                Remove
              </Button>
            </span>
          )}
        </div>
      ))}
    </>
  );
}

type Which = "network" | "one" | "any";

/** "Share a folder…" (4): the folder, then which computers, then what they may do. */
function ShareDialog({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (row: Row) => void;
}) {
  const [folder, setFolder] = useState<string>(NFS_NOT_SHARED[0].name);
  const [which, setWhich] = useState<Which>("network");
  const [rw, setRw] = useState<"ro" | "rw">("ro");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ls-dialog">
        <DialogHeader>
          <DialogTitle>Share a folder with Linux</DialogTitle>
          <DialogDescription>It waits in the save bar.</DialogDescription>
        </DialogHeader>
        <div className="ls-dialog-step">
          <p className="ls-dialog-step-head">Folder</p>
          <ChoiceCards<string>
            label="Folder"
            name="nfs-folder"
            value={folder}
            onChange={setFolder}
            options={NFS_NOT_SHARED.map((x) => ({
              value: x.name,
              title: x.name,
              line: x.storage,
              unavailable: "refused" in x ? x.refused : undefined,
            }))}
          />
        </div>
        <div className="ls-dialog-step">
          <p className="ls-dialog-step-head">Computers</p>
          <ChoiceCards<Which>
            label="Which computers may open it"
            name="nfs-which"
            value={which}
            onChange={setWhich}
            options={[
              {
                value: "network",
                title: "My home network",
                line: HOME_RANGE,
                recommended: true,
              },
              {
                value: "one",
                title: "One computer",
                line: "The address you type",
              },
              {
                value: "any",
                title: "Any computer",
                line: "Anyone who can reach the NAS",
                warn: `NFS asks for no password. Any computer that reaches the NAS can open ${folder}.`,
              },
            ]}
          />
        </div>
        <div className="ls-dialog-step">
          <p className="ls-dialog-step-head">Access</p>
          <SegmentedChoice
            aria-label="What they may do"
            options={[
              { value: "ro", label: "Read only" },
              { value: "rw", label: "Read and change" },
            ]}
            value={rw}
            onValueChange={setRw}
          />
        </div>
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
              onAdd({
                folder,
                added: true,
                entry: {
                  id: `new-${folder}-${which}`,
                  reach: which,
                  who:
                    which === "network"
                      ? HOME_RANGE
                      : which === "one"
                        ? "192.0.2.10"
                        : "*",
                  rw: rw === "rw",
                },
              });
            }}
          >
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
