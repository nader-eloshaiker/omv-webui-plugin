// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: a ZFS file system's page, redesigned (docs/design/redesign-zfs.md 5). Development only
// (UI-11). Its question: how much does it hold, what uses it, and which snapshots keep its older files.
// The header answers, then draws the pool's space with this file system lit and the others muted, so
// "shared with the other file systems" is seen. The snapshots are points on a line that ends in Now;
// rolling back strikes the line from the newest point to Now, deleting one strikes that point. Every
// button only shows a note or opens its confirmation; nothing is read or written (UI-4). The figures
// stand for Zfs.listPools, Zfs.getAllSnapshots and ShareMgmt.getList (see pageData.ts).
import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ChoiceCard,
  ChoiceCards,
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
  PairStack,
  SizeField,
  StatusIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TaskLog,
  TypeToConfirmDialog,
} from "@omv-webui/react-ui-components";
import { Fragment, type ReactNode, useId, useState } from "react";
import { PoolSpaceBar } from "../../components/molecules/PoolSpaceBar.tsx";
import { SnapshotLine } from "../../components/molecules/SnapshotLine.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  type FsFixture,
  NOW,
  type SnapshotFixture,
  SNAPSHOTS,
  spaceParts,
  TANK_FS,
  TANK_OWN,
  TANK_TOTAL,
  usedOf,
} from "./pageData.ts";
import { bytes, SNAPSHOT_WORDS, SPACE_WORDS_HIGHLIGHT, TiB } from "./words.tsx";
import "./zfs-pages.css";

type Note = (text: string) => void;
type Case = "snapshots" | "limit" | "none" | "rollback" | "delete-snapshot";

/** Which file system each state shows, and which dialog stands open. */
const CASES: Record<
  Case,
  { fs: string; dialog?: "rollback" | "delete-snapshot" }
> = {
  snapshots: { fs: "media" },
  limit: { fs: "backup" },
  none: { fs: "documents" },
  rollback: { fs: "media", dialog: "rollback" },
  "delete-snapshot": { fs: "media", dialog: "delete-snapshot" },
};
const isCase = (s: string): s is Case => s in CASES;

/** The file system a delete of a snapshot names in the dialog state. */
const DELETE_TARGET = "before-upgrade";
/** The name the NAS gives a snapshot taken now (phase-5-zfs 5.3). */
const TAKEN_NOW = "2026-12-05_12-00-00";

const listWords = (names: readonly string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1] ?? ""}`;

// ---- The page -----------------------------------------------------------------------------------

export function ZfsFsLab({ state, onNote }: { state: string; onNote: Note }) {
  const which: Case = isCase(state) ? state : "snapshots";
  const setup = CASES[which];
  const fs =
    TANK_FS.find((f) => f.name === setup.fs) ??
    (TANK_FS[0] as FsFixture | undefined);
  const [taken, setTaken] = useState(false);
  const [rollback, setRollback] = useState(setup.dialog === "rollback");
  const [deleteSnap, setDeleteSnap] = useState<string | null>(
    setup.dialog === "delete-snapshot" ? DELETE_TARGET : null,
  );
  const [deleting, setDeleting] = useState(false);
  if (!fs) {
    return null;
  }
  const full = `tank/${fs.name}`;
  const snaps: SnapshotFixture[] = [
    ...(SNAPSHOTS[fs.name] ?? []),
    ...(taken ? [{ name: TAKEN_NOW, used: 0 }] : []),
  ];
  const newest = snaps[snaps.length - 1];
  const others = TANK_FS.length - 1;

  return (
    <Page className="max-w-4xl">
      <PageHeader
        before={
          <Breadcrumbs aria-label="Breadcrumb">
            <BreadcrumbItem
              href="#zfs"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens ZFS.");
              }}
            >
              ZFS
            </BreadcrumbItem>
            <BreadcrumbItem
              href="#zfs-tank"
              onClick={(event) => {
                event.preventDefault();
                onNote("Opens the pool tank.");
              }}
            >
              tank
            </BreadcrumbItem>
          </Breadcrumbs>
        }
        title={
          <h1
            className="text-title text-foreground"
            aria-label={`ZFS file system ${full}`}
          >
            {full}
          </h1>
        }
        subtitle={`ZFS file system on tank, ${bytes(fs.used)} used`}
      >
        <div role="status" className="lzp-answer-block">
          <p className="lzp-answer">
            <span className="lzp-answer-word" data-status="ok">
              <StatusIcon status="ok" className="size-5" />
              OK
            </span>{" "}
            Mounted and ready.
          </p>
        </div>
        <div className="lzp-fs-space">
          <PoolSpaceBar
            total={TANK_TOTAL}
            parts={spaceParts(TANK_FS)}
            ownFolder={TANK_OWN}
            highlight={fs.name}
            format={bytes}
            words={SPACE_WORDS_HIGHLIGHT}
          />
          <p className="lzp-muted">
            {fs.limit === null
              ? `It shares tank’s ${bytes(TANK_TOTAL - usedOf(TANK_FS, TANK_OWN))} of free space with ${String(others)} other file systems.`
              : `It may grow to ${bytes(fs.limit)}, its limit. Up to then it shares tank’s free space with ${String(others)} other file systems.`}
          </p>
        </div>
        <OnThisPage />
      </PageHeader>

      <SharedFolders fs={fs} onNote={onNote} />
      <Snapshots
        fs={fs}
        snaps={snaps}
        taken={taken}
        onTake={() => {
          if (taken) {
            onNote("Takes another snapshot.");
          } else {
            setTaken(true);
          }
        }}
        onRollback={() => {
          setRollback(true);
        }}
        onDelete={(name) => {
          setDeleteSnap(name);
        }}
      />
      <Settings key={fs.name} fs={fs} onNote={onNote} />
      <Details fs={fs} />
      <Delete
        fs={fs}
        snaps={snaps}
        onNote={onNote}
        onDelete={() => {
          setDeleting(true);
        }}
      />

      {newest ? (
        <TypeToConfirmDialog
          open={rollback}
          onOpenChange={setRollback}
          className="lzp-dialog"
          title={
            <>
              Roll {full} back to{" "}
              <span className="lzp-nowrap">{`${newest.name}?`}</span>
            </>
          }
          description={
            <>
              Every change to <Identifier>{full}</Identifier> since this
              snapshot is lost: files saved since are deleted, and files changed
              or deleted since go back to how they were. This cannot be undone.
            </>
          }
          confirmText={full}
          prompt={`Type ${full} to confirm.`}
          confirmLabel="Roll back"
          cancelLabel="Cancel"
          onConfirm={() => {
            setRollback(false);
            onNote(`Rolls ${full} back to ${newest.name}.`);
          }}
        >
          <div className="lzp-dialog-picture" aria-hidden="true">
            <LineStrip>
              <SnapshotLine
                names={snaps.map((s) => s.name)}
                now={NOW}
                words={SNAPSHOT_WORDS}
                mode="rollback"
              />
            </LineStrip>
          </div>
          <div className="lzp-setting">
            {fs.shared.length > 0 ? (
              <p>
                People using {listWords(fs.shared.map((s) => s.name))} see their
                files change at once. Ask them to close their files first.
              </p>
            ) : null}
            <p className="lzp-dialog-note">The snapshot itself is kept.</p>
          </div>
        </TypeToConfirmDialog>
      ) : null}

      <TypeToConfirmDialog
        open={deleteSnap !== null}
        onOpenChange={(next) => {
          if (!next) {
            setDeleteSnap(null);
          }
        }}
        className="lzp-dialog"
        title={
          <>
            Delete snapshot{" "}
            <span className="lzp-nowrap">{`${deleteSnap ?? ""}?`}</span>
          </>
        }
        description={
          <>
            Of <Identifier>{full}</Identifier>, holding{" "}
            {bytes(snaps.find((s) => s.name === deleteSnap)?.used ?? 0)}. The
            older versions of files that only this snapshot keeps are lost. This
            cannot be undone.
          </>
        }
        confirmText={deleteSnap ?? ""}
        prompt={`Type ${deleteSnap ?? ""} to confirm.`}
        confirmLabel="Delete snapshot"
        cancelLabel="Cancel"
        onConfirm={() => {
          setDeleteSnap(null);
          onNote(`Deletes the snapshot ${deleteSnap ?? ""}.`);
        }}
      >
        <div className="lzp-dialog-picture" aria-hidden="true">
          <LineStrip>
            <SnapshotLine
              names={snaps.map((s) => s.name)}
              now={NOW}
              words={SNAPSHOT_WORDS}
              mode="delete"
              {...(deleteSnap === null ? {} : { target: deleteSnap })}
            />
          </LineStrip>
        </div>
        <p>
          The files in <Identifier>{full}</Identifier> now are not touched.
        </p>
      </TypeToConfirmDialog>

      <TypeToConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        className="lzp-dialog"
        title={`Delete file system ${full}?`}
        description={
          <>
            Every file in <Identifier>{full}</Identifier> is lost
            {snaps.length > 0
              ? `, and all ${String(snaps.length)} of its snapshots`
              : ""}
            . This cannot be undone.
          </>
        }
        confirmText={full}
        prompt={`Type ${full} to confirm.`}
        confirmLabel="Delete file system"
        cancelLabel="Cancel"
        onConfirm={() => {
          setDeleting(false);
          onNote(`Deletes the file system ${full}.`);
        }}
      >
        <div className="lzp-dialog-picture">
          <DeletePicture
            item={full}
            dependents={snaps.map((s) => ({
              id: s.name,
              label: `Snapshot ${s.name}`,
            }))}
            caption={`${full} and its files are deleted. Nothing else uses it.`}
          />
        </div>
        <p className="lzp-dialog-note">
          On pool tank, in the folder /{full}, holding {bytes(fs.used)}. Its
          space becomes free for the other file systems on tank.
        </p>
      </TypeToConfirmDialog>
    </Page>
  );
}

/**
 * The snapshot line at its own size: on a narrow screen it scrolls sideways and opens at its right
 * end, where Now and the newest snapshot are, rather than shrinking its names out of reading.
 */
function LineStrip({ children }: { children: ReactNode }) {
  return (
    <div className="lzp-line-scroll">
      <div className="lzp-line-inner">{children}</div>
    </div>
  );
}

function OnThisPage() {
  const items = [
    ["fs-shared", "Shared folders"],
    ["fs-snapshots", "Snapshots"],
    ["fs-settings", "Settings"],
    ["fs-details", "Technical details"],
    ["fs-delete", "Delete"],
  ] as const;
  return (
    <nav aria-label="On this page">
      <ul className="lzp-jump">
        {items.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} className={routerLinkClass}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// ---- Shared folders on it (5.3, 1) --------------------------------------------------------------

function SharedFolders({ fs, onNote }: { fs: FsFixture; onNote: Note }) {
  return (
    <PageSection id="fs-shared" heading="Shared folders on it">
      {fs.shared.length === 0 ? (
        <div className="lzp-handover">
          <p>
            No shared folder is on this file system yet. Share a folder on it to
            reach its files from other computers.
          </p>
          <Button
            variant="primary"
            onClick={() => {
              onNote(`Opens Add a shared folder on tank/${fs.name}.`);
            }}
          >
            <Icon name="shared-folder" mark="create" size={16} />
            Share a folder on it
          </Button>
        </div>
      ) : (
        <ul className="lzp-shares">
          {fs.shared.map((s) => (
            <li key={s.name} className="lzp-share">
              <span className="lzp-share-name">
                <Icon name="shared-folder" size={20} className="lzp-icon" />
                <button
                  type="button"
                  className={routerLinkClass}
                  aria-label={`Open shared folder ${s.name}`}
                  onClick={() => {
                    onNote(`Opens the shared folder ${s.name}.`);
                  }}
                >
                  {s.name}
                </button>
              </span>
              <span className="lzp-muted lzp-small">{s.via}</span>
            </li>
          ))}
        </ul>
      )}
    </PageSection>
  );
}

// ---- Snapshots (5.2) ----------------------------------------------------------------------------

function Snapshots({
  fs,
  snaps,
  taken,
  onTake,
  onRollback,
  onDelete,
}: {
  fs: FsFixture;
  snaps: SnapshotFixture[];
  taken: boolean;
  onTake: () => void;
  onRollback: () => void;
  onDelete: (name: string) => void;
}) {
  const full = `tank/${fs.name}`;
  const total = snaps.reduce((sum, s) => sum + s.used, 0);
  const none = snaps.length === 0;
  return (
    <PageSection id="fs-snapshots" heading="Snapshots">
      <div className="lzp-snap-picture">
        <LineStrip>
          <SnapshotLine
            names={snaps.map((s) => s.name)}
            now={NOW}
            words={SNAPSHOT_WORDS}
            {...(taken ? { arriving: TAKEN_NOW } : {})}
          />
        </LineStrip>
        <div className="lzp-snap-take">
          {none ? (
            <p className="lzp-prose">
              There are no snapshots yet. Take one before a big change, so you
              can go back.
            </p>
          ) : (
            <p className="lzp-snap-count">
              {`${String(snaps.length)} snapshots, holding ${bytes(total)}.`}
            </p>
          )}
          <Button variant={none ? "primary" : "neutral"} onClick={onTake}>
            Take a snapshot now
          </Button>
          {taken ? (
            <p role="status" className="lzp-taken">
              Snapshot <Identifier>{TAKEN_NOW}</Identifier> taken.
            </p>
          ) : null}
        </div>
      </div>
      <p className="lzp-prose">
        To get back one file, there is no need to roll back. Each snapshot’s
        files are in the hidden folder <Identifier>.zfs/snapshot</Identifier>{" "}
        inside this file system’s folder.
      </p>
      {none ? null : (
        <PairStack>
          <Table
            aria-label={`Snapshots of ${full}`}
            frameLabel={`Snapshots of ${full}`}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Snapshot</TableHead>
                <TableHead numeric>
                  <span className="lzp-head-stack">
                    <span>Holds</span>
                    <span className="lzp-head-hint">
                      Space freed if you delete it
                    </span>
                  </span>
                </TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {snaps.map((s, i) => {
                const isNewest = i === snaps.length - 1;
                return (
                  <TableRow key={s.name}>
                    <TableCell narrow="title">
                      <span className="lzp-snap-name">
                        <Identifier>{s.name}</Identifier>
                        {isNewest ? (
                          <span className="lzp-muted lzp-small">Newest</span>
                        ) : null}
                      </span>
                    </TableCell>
                    <TableCell label="Holds" numeric>
                      {bytes(s.used)}
                    </TableCell>
                    <TableCell className="lzp-actions-cell">
                      <span className="lzp-actions">
                        {isNewest ? (
                          <Button
                            variant="neutral"
                            size="sm"
                            aria-label={`Roll ${full} back to snapshot ${s.name}`}
                            onClick={onRollback}
                          >
                            Roll back…
                          </Button>
                        ) : null}
                        <Button
                          variant="neutral"
                          size="sm"
                          aria-label={`Delete snapshot ${s.name} of ${full}`}
                          onClick={() => {
                            onDelete(s.name);
                          }}
                        >
                          Delete…
                        </Button>
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <div className="lzp-table-notes">
            <p>
              To go back further, delete the newer snapshots first. Each one you
              delete is gone.
            </p>
            <p>
              Automatic snapshots on a schedule are set up in the classic
              interface.{" "}
              <ExternalLink
                href="/#/storage/zfs/snapshotjobs"
                newTabLabel="(opens in a new tab)"
              >
                Snapshot schedules in the classic interface
              </ExternalLink>
            </p>
          </div>
        </PairStack>
      )}
    </PageSection>
  );
}

// ---- Settings (5.3, 2) --------------------------------------------------------------------------

function Settings({ fs, onNote }: { fs: FsFixture; onNote: Note }) {
  const limitId = useId();
  const compressionId = useId();
  const start = {
    limit: fs.limit === null ? "none" : "upTo",
    amount: fs.limit === null ? "" : String(fs.limit / TiB),
    unit: fs.limit === null ? "G" : "T",
    compression: fs.compression === "zstd" ? "keep" : fs.compression,
  };
  const [limit, setLimit] = useState(start.limit);
  const [amount, setAmount] = useState(start.amount);
  const [unit, setUnit] = useState(start.unit);
  const [compression, setCompression] = useState<string>(start.compression);
  const [saved, setSaved] = useState(false);
  const changed =
    limit !== start.limit ||
    compression !== start.compression ||
    (limit === "upTo" && (amount !== start.amount || unit !== start.unit));
  return (
    <PageSection id="fs-settings" heading="Settings">
      <div className="lzp-settings">
        <div className="lzp-setting">
          <h3 id={limitId} className="lzp-setting-question">
            How large may it grow?
          </h3>
          <ChoiceCards
            aria-labelledby={limitId}
            value={limit}
            onValueChange={(v) => {
              setLimit(v);
              setSaved(false);
            }}
          >
            <ChoiceCard
              value="none"
              title="No limit"
              line="It can use all of tank’s free space."
            />
            <ChoiceCard
              value="upTo"
              title="Up to a size"
              line="A limit keeps it from filling the pool for the others."
            />
          </ChoiceCards>
          {limit === "upTo" ? (
            <div className="lzp-size">
              <SizeField
                label="Largest size"
                value={amount}
                onValueChange={(v) => {
                  setAmount(v);
                  setSaved(false);
                }}
                unit={unit}
                units={[
                  { value: "G", label: "GiB" },
                  { value: "T", label: "TiB" },
                ]}
                onUnitChange={(u) => {
                  setUnit(u);
                  setSaved(false);
                }}
                unitLabel="Unit"
                hint={`It holds ${bytes(fs.used)} now.`}
              />
            </div>
          ) : null}
          <p className="lzp-setting-hint">
            Changing the limit does not move or delete any file.
          </p>
        </div>
        <div className="lzp-setting">
          <h3 id={compressionId} className="lzp-setting-question">
            Compression
          </h3>
          <ChoiceCards
            aria-labelledby={compressionId}
            value={compression}
            onValueChange={(v) => {
              setCompression(v);
              setSaved(false);
            }}
          >
            <ChoiceCard
              value="lz4"
              title="On"
              term="LZ4"
              recommended="Recommended"
              line="Files take less space, with no noticeable cost in speed."
            />
            <ChoiceCard
              value="off"
              title="Off"
              line="Files are stored as they are."
            />
            {fs.compression === "zstd" ? (
              <ChoiceCard
                value="keep"
                title="Keep zstd"
                line="Set in the classic interface: smaller files, more work for the NAS."
              />
            ) : null}
          </ChoiceCards>
          <p className="lzp-setting-hint">
            Only files saved from now on are affected; files already there stay
            as they are.
          </p>
        </div>
        <div className="lzp-save">
          <Button
            variant="primary"
            disabled={!changed || saved}
            focusableWhenDisabled
            onClick={() => {
              setSaved(true);
              onNote("Saves the settings of the file system.");
            }}
          >
            Save
          </Button>
          <p className="lzp-saved" role="status">
            {saved
              ? "Saved. Apply the pending changes to finish."
              : changed
                ? "You have changes that are not saved."
                : null}
          </p>
        </div>
      </div>
    </PageSection>
  );
}

// ---- Details and delete (5.3, 3 and 4) ----------------------------------------------------------

function Details({ fs }: { fs: FsFixture }) {
  const [open, setOpen] = useState(false);
  const full = `tank/${fs.name}`;
  const props = [
    "NAME          PROPERTY        VALUE                  SOURCE",
    `${full.padEnd(14)}type            filesystem             -`,
    `${full.padEnd(14)}used            ${bytes(fs.used).replace(" ", "").replace("iB", "").padEnd(23)}-`,
    `${full.padEnd(14)}mountpoint      /${full.padEnd(22)}default`,
    `${full.padEnd(14)}quota           ${(fs.limit === null ? "none" : `${String(fs.limit / TiB)}T`).padEnd(23)}${fs.limit === null ? "default" : "local"}`,
    `${full.padEnd(14)}compression     ${fs.compression.padEnd(23)}${fs.compression === "lz4" ? "inherited from tank" : "local"}`,
    `${full.padEnd(14)}compressratio   1.18                   -`,
    `${full.padEnd(14)}atime           off                    inherited from tank`,
  ];
  return (
    <PageSection
      id="fs-details"
      heading="Technical details"
      lead="Every ZFS setting of this file system. Showing them reads the file system’s settings from the pool, which may wake its disks."
    >
      <FactList>
        <FactListItem>
          <FactListLabel>Its folder on the NAS</FactListLabel>
          <FactListValue>
            <span className="lzp-copy-row">
              <Identifier>{`/${full}`}</Identifier>
              <CopyButton
                text={`/${full}`}
                label="Copy the folder"
                copiedLabel="Copied"
                selectedLabel="Selected. Press Ctrl+C to copy."
                size="icon-sm"
              />
            </span>
          </FactListValue>
        </FactListItem>
      </FactList>
      <Disclosure open={open} onOpenChange={setOpen}>
        <DisclosureTrigger>
          {open ? "Hide technical details" : "Show technical details"}
        </DisclosureTrigger>
        <DisclosurePanel className="lzp-details">
          <TaskLog
            lines={props}
            label={`Technical details of ${full}`}
            copyLabel="Copy"
            copiedLabel="Copied"
            selectedLabel="Selected. Press Ctrl+C to copy."
            size="page"
            wrap={false}
            follow={false}
          />
        </DisclosurePanel>
      </Disclosure>
    </PageSection>
  );
}

function Delete({
  fs,
  snaps,
  onNote,
  onDelete,
}: {
  fs: FsFixture;
  snaps: SnapshotFixture[];
  onNote: Note;
  onDelete: () => void;
}) {
  const blocked = fs.shared.length > 0;
  return (
    <PageSection
      id="fs-delete"
      heading="Delete this file system"
      className="border-t border-border pt-6"
      lead={
        snaps.length > 0
          ? "Deleting a file system erases every file in it and all its snapshots."
          : "Deleting a file system erases every file in it."
      }
    >
      {blocked ? (
        <div className="lzp-blocked lzp-blocked-stack">
          <Button variant="neutral" disabled focusableWhenDisabled>
            Delete file system…
          </Button>
          <div className="lzp-blocked-why">
            <p>
              Shared folders use it:{" "}
              {fs.shared.map((s, i) => (
                <Fragment key={s.name}>
                  {s.name}
                  {i < fs.shared.length - 2
                    ? ", "
                    : i === fs.shared.length - 2
                      ? " and "
                      : "."}
                </Fragment>
              ))}
            </p>
            <p className="lzp-muted">
              Remove them first, in Shared folders.{" "}
              <button
                type="button"
                className={routerLinkClass}
                onClick={() => {
                  onNote("Opens Shared folders.");
                }}
              >
                Open Shared folders
              </button>
            </p>
          </div>
        </div>
      ) : (
        <div>
          <Button variant="neutral" onClick={onDelete}>
            Delete file system…
          </Button>
        </div>
      )}
    </PageSection>
  );
}
