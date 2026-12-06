// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Linux sharing, redesigned (docs/design/redesign-services.md 4). The answer, "NFS asks for
// no password" once, and the door switch, with the door picture beside them; the folders shared this
// way grouped by folder, each entry drawn as a folder's page draws it, its access a segmented control
// and Remove a change in the save bar; "Share a folder…" adds an entry as a new row. Development only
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
  Icon,
  Page,
  PageSection,
  SegmentedChoice,
} from "@omv-webui/react-ui-components";
import { Network, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { ChoiceCards } from "../forms/parts.tsx";
import type { DoorItem } from "./DoorPicture.tsx";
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
  DoorPlate,
  DoorSwitch,
  FolderCell,
  GoRow,
  HeaderFoot,
  type Note,
  NothingYet,
  NotRunningCard,
  Pending,
  ServiceHeader,
  ServiceSaveBar,
  WarnLine,
  WhatIs,
} from "./servicePage.tsx";
import { Address } from "./SmbLab.tsx";
import { count, listWords } from "./words.ts";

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
      return `${e.who} (set in the classic interface)`;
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

/** The open door: NFS asks for no password (rethink 5.5, guest access). */
function OpenDoorGlyph() {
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
      <path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21M3 21h18" />
      <path d="M5 3.4l6.5 1.8v16.6L5 21Z" />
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
  const [pending, setPending] = useState({ door: false, rows: false });
  const [light, setLight] = useState(0);
  const [dialog, setDialog] = useState(f.dialog ?? false);

  const live = rows.filter((r) => !r.removed);
  const folders = [...new Set(live.map((r) => r.folder))].sort((a, b) =>
    a.localeCompare(b),
  );
  const savedFolders = [...new Set(saved.map((r) => r.folder))].sort();
  const anyWide = [
    ...new Set(
      saved.filter((r) => r.entry.reach === "any").map((r) => r.folder),
    ),
  ];

  // What changed, entry by entry.
  const doorChanged = enable !== savedEnable;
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
          last
            ? ` ${r.folder} is then not shared with Linux computers at all.`
            : ""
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
  const changes = (doorChanged ? 1 : 0) + lines.length;
  const notApplied = pending.door || (doorChanged && enable);

  const items: DoorItem[] = folders.map((name) => {
    const entries = live.filter((r) => r.folder === name);
    const widest =
      entries.find((r) => r.entry.reach === "any") ??
      entries.find((r) => r.entry.reach === "network") ??
      entries.find((r) => r.entry.reach === "classic") ??
      entries[0];
    return {
      id: name,
      name,
      word:
        widest?.entry.reach === "any"
          ? "Any computer"
          : (widest?.entry.who ?? ""),
      warn: widest?.entry.reach === "any",
      pending: entries.some((r) => r.added),
    };
  });

  const picture = {
    kind: "nfs" as const,
    knock: ["Linux computers", "and media players"],
    door: "NFS",
    state: !enable
      ? ("off" as const)
      : f.running || notApplied
        ? ("running" as const)
        : ("notRunning" as const),
    stateWord: !enable
      ? "Off"
      : notApplied
        ? "Not applied yet"
        : f.running
          ? "Running"
          : "Not running",
    cutWords: !enable ? ["Off"] : ["Not running"],
    pending: notApplied && enable,
    items,
    emptyWord: "No shared folder yet",
    light,
  };

  const noPassword = (
    <p className="ls-note-line">
      <OpenDoorGlyph />
      <span>
        <strong>NFS asks for no password.</strong> A computer that is let in
        says which person is using it, by number, and the NAS believes it. Let
        in only computers you trust.
      </span>
    </p>
  );

  let answer: ReactNode;
  if (!savedEnable) {
    answer = (
      <Answer
        status="disabled"
        word="Off"
        after={
          savedFolders.length > 0 ? (
            <p className="lzp-small lzp-muted">
              {count(savedFolders.length, "folder is", "folders are")} set up
              for it: {listWords(savedFolders)}.
            </p>
          ) : null
        }
      >
        No folder can be reached over NFS.
      </Answer>
    );
  } else if (pending.door) {
    answer = (
      <Answer status={null} word="Turned on.">
        It starts when you apply the pending changes.
      </Answer>
    );
  } else if (savedFolders.length === 0) {
    answer = (
      <Answer status="ok" word="OK" after={noPassword}>
        It is on, but no folder is shared this way yet.
      </Answer>
    );
  } else {
    answer = (
      <Answer
        status="ok"
        word="OK"
        after={
          <>
            {anyWide.length > 0 ? (
              <WarnLine>
                Any computer that can reach the NAS can open{" "}
                {listWords(anyWide)}.
              </WarnLine>
            ) : null}
            {noPassword}
          </>
        }
      >
        Linux computers and media players can open{" "}
        {count(savedFolders.length, "shared folder", "shared folders")}:{" "}
        {listWords(savedFolders)}.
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
      door: p.door || (doorChanged && enable),
      rows: p.rows || lines.length > 0,
    }));
    if (enable && savedEnable) {
      setLight((n) => n + 1);
    }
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
        name="Linux sharing"
        term="NFS"
        picture={<DoorPlate {...picture} />}
      >
        {answer}
        <DoorSwitch
          label="Share folders with Linux computers and media players"
          checked={enable}
          changed={doorChanged}
          onChange={setEnable}
          line={
            enable
              ? "When it is off, no folder can be reached over NFS."
              : savedFolders.length > 0
                ? `When it is on, the ${count(savedFolders.length, "folder", "folders")} below can be reached again.`
                : "When it is on, Linux computers can reach the folders you share with them."
          }
          unavailable={
            f.noVersion
              ? "No NFS version is chosen, so it cannot be turned on. Choose them in the classic interface."
              : undefined
          }
        />
        <HeaderFoot
          what="Linux sharing"
          onNote={onNote}
          jumps={[
            ["nfs-shared", "Shared with Linux and media players"],
            ["nfs-settings", "Settings"],
          ]}
        />
        <WhatIs question="What is Linux sharing?">
          <p>
            Linux and Unix computers, and some media players, reach shared
            folders over NFS. NFS does not ask for a password: it lets in
            computers by their network address.
          </p>
        </WhatIs>
      </ServiceHeader>

      {savedEnable && !f.running && !pending.door ? (
        <NotRunningCard
          sentence="Folders shared over NFS cannot be reached. The NFS service details may say why."
          button="Open the NFS service details"
          onNote={onNote}
        />
      ) : null}

      <PageSection
        id="nfs-shared"
        heading={
          <>
            Shared with Linux and media players
            {pending.rows ? <Pending /> : null}
          </>
        }
      >
        {rows.length === 0 ? (
          <NothingYet
            title={
              enable
                ? "No folder is shared with Linux computers yet."
                : "Linux sharing is off, and no folder is shared with Linux computers yet."
            }
            line="Choose a folder and say which computers may open it."
            action={add}
          />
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
          </div>
        )}
      </PageSection>

      <PageSection id="nfs-settings" heading="Settings">
        <div className="ls-section-body">
          <div className="ls-settings">
            <p className="ls-statement">
              <span className="ls-statement-label">NFS versions offered</span>
              <span className="lzp-muted">
                {f.noVersion
                  ? "None is chosen."
                  : "NFSv3, NFSv4, NFSv4.1 and NFSv4.2."}
              </span>
            </p>
          </div>
          <ClassicLine
            line="NFS versions and other NFS options are in the classic interface."
            link="NFS settings in the classic interface"
            href="/#/services/nfs/settings"
          />
          <GoRow
            icon={<Network className="size-5" />}
            link="See what is shared now"
            onNote={onNote}
          />
        </div>
      </PageSection>

      <ServiceSaveBar
        count={changes}
        words={listWords(
          [
            doorChanged ? `Linux sharing turned ${enable ? "on" : "off"}` : "",
            lines.length > 0
              ? count(lines.length, "entry", "entries") + " changed"
              : "",
          ].filter(Boolean),
        )}
        cuts={[
          ...(doorChanged && !enable && savedFolders.length > 0
            ? [
                {
                  id: "off",
                  text: `Turns off Linux sharing. ${listWords(savedFolders)} can no longer be opened from Linux computers or media players. The files stay.`,
                },
                {
                  id: "off-close",
                  text: "Computers that use these folders may stop responding until they are told the folders are gone. Close their files first.",
                },
              ]
            : []),
          ...lines,
        ]}
        writes={[
          ...(doorChanged ? [{ what: "Linux sharing's settings" }] : []),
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
                <>
                  <code className="ls-mono">{r.entry.who}</code>{" "}
                  <span className="lzp-muted">
                    (set in the classic interface)
                  </span>
                </>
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
                The administrator of the computers let in by this entry acts as
                this NAS&apos;s administrator on the files of {folder}: they can
                read, change and delete every file, whatever its permissions.
                This was set in the classic interface.
              </WarnLine>
            ) : null}
            {r.entry.options && !r.removed ? (
              <span className="lzp-small lzp-muted">
                Other NFS options:{" "}
                <code className="ls-mono">{r.entry.options}</code> (set in the
                classic interface)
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
          <DialogTitle>Share a folder with Linux computers</DialogTitle>
          <DialogDescription>
            It is added as a new row. Nothing reaches a computer until you save
            and apply.
          </DialogDescription>
        </DialogHeader>
        <div className="ls-dialog-step">
          <p className="ls-dialog-step-head">Which folder?</p>
          <ChoiceCards<string>
            label="Which folder"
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
          <p className="ls-dialog-step-head">Which computers?</p>
          <ChoiceCards<Which>
            label="Which computers may open it"
            name="nfs-which"
            value={which}
            onChange={setWhich}
            options={[
              {
                value: "network",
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
                warn: `Any computer that can reach this NAS may use ${folder}. NFS asks for no password, so this includes visitors' computers and anything that gets into your network.`,
              },
            ]}
          />
        </div>
        <div className="ls-dialog-step">
          <p className="ls-dialog-step-head">What may they do?</p>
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
