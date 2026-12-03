// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: the file systems list, redesigned (docs/design/redesign-add-storage.md 2). Development
// only (UI-11). Its question is how full each file system is and whether it is working. One table in
// two groups, Mounted and Found on the disks, not mounted, with the same columns; under 40rem the table
// stacks as every table does (style guide 5.2): the name as the title, the status word beside it, and
// each other column a labelled line. Every button only shows a note; nothing is written (UI-4).
import type { IconName } from "@omv-webui/react-ui-components";
import {
  Button,
  EmptyState,
  Icon,
  MenuItem,
  MenuSeparator,
  SegmentBar,
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeletonRows,
  TableStateRow,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { useState } from "react";
import type { FsRow, FsSentence, FsTableCase } from "./fsModel.ts";
import {
  freeGiB,
  fsHealth,
  fsName,
  fsRows,
  fsSummary,
  groupFs,
  pastLevel,
} from "./fsModel.ts";
import {
  Identity,
  Missing,
  PageHead,
  RowActions,
  StatusCell,
  SummaryProblem,
} from "./parts.tsx";
import type { FsTableState } from "./states.ts";

type Phase = "ready" | "loading" | "error";

const KIND_ICON: Record<FsRow["disk"]["kind"], IconName> = {
  hdd: "disk-hdd",
  ssd: "disk-ssd",
  nvme: "disk-nvme",
  usb: "disk-usb",
};

const KIND_WORD: Record<FsRow["disk"]["kind"], string> = {
  hdd: "hard disk",
  ssd: "SSD",
  nvme: "NVMe SSD",
  usb: "USB disk",
};

const COLUMNS = 7;

function seed(state: FsTableState): { phase: Phase; rows: FsRow[] } {
  switch (state) {
    case "loading":
      return { phase: "loading", rows: [] };
    case "error":
      return { phase: "error", rows: [] };
    default:
      return { phase: "ready", rows: fsRows(state satisfies FsTableCase) };
  }
}

const pct = (n: number) => `${String(n)}%`;

export function FileSystemsTable({
  state,
  onNote,
}: {
  state: FsTableState;
  onNote: (text: string) => void;
}) {
  const initial = seed(state);
  const [phase, setPhase] = useState<Phase>(initial.phase);
  const [menuRow, setMenuRow] = useState<string | null>(null);
  const rows = initial.rows;
  const groups = groupFs(rows);
  const onlySystem = rows.every((r) => r.system === true);

  const retry = () => {
    setPhase("loading");
    window.setTimeout(() => {
      setPhase(initial.phase === "error" ? "error" : "ready");
    }, 900);
  };

  const sentences: FsSentence[] =
    phase === "loading"
      ? [{ text: "Reading file systems…" }]
      : phase === "error"
        ? [{ text: "The file systems could not be read." }]
        : fsSummary(rows);

  const menuFor = (r: FsRow) => {
    const name = fsName(r);
    return (
      <>
        <MenuItem
          onClick={() => {
            onNote(`Opens ${name}.`);
          }}
        >
          <Icon name="file-system" size={16} />
          Open
        </MenuItem>
        {typeof r.folders === "number" && r.folders > 0 ? (
          <MenuItem
            onClick={() => {
              onNote(`Opens the shared folders on ${name}.`);
            }}
          >
            <Icon name="shared-folder" size={16} />
            Its shared folders
          </MenuItem>
        ) : null}
        {r.system ? null : (
          <>
            <MenuSeparator />
            {r.state === "missing" ? (
              <MenuItem
                onClick={() => {
                  onNote(`Opens Forget ${name}.`);
                }}
              >
                <Icon name="wipe" size={16} />
                Forget it…
              </MenuItem>
            ) : (
              <MenuItem
                onClick={() => {
                  onNote(`Opens Unmount ${name}.`);
                }}
              >
                <Icon name="mount" size={16} />
                Unmount…
              </MenuItem>
            )}
          </>
        )}
      </>
    );
  };

  const row = (r: FsRow) => {
    const name = fsName(r);
    const health = fsHealth(r);
    const reason =
      r.state === "missing"
        ? "Its disk may be disconnected or have failed."
        : pastLevel(r)
          ? `Past its warning level of ${pct(r.level)}.`
          : undefined;
    const word =
      r.state === "missing"
        ? "Missing"
        : r.state === "notMounted"
          ? "Not mounted"
          : undefined;
    return (
      <TableRow
        key={r.id}
        className="lt-row lt-fs-row"
        data-tone={health === "ok" || health === "unknown" ? undefined : health}
      >
        <TableCell narrow="title">
          <Identity
            icon={<Icon name="file-system" size={20} />}
            name={name}
            tag={<span className="lt-term">{r.type}</span>}
            line={r.system ? "Where openmediavault is installed" : undefined}
            onOpen={() => {
              onNote(`Opens ${name}.`);
            }}
            tabbable
          />
        </TableCell>
        <TableCell narrow="aside" className="lt-fs-status">
          <StatusCell
            status={health}
            {...(word ? { word } : {})}
            {...(reason ? { reason } : {})}
          />
        </TableCell>
        {/* Stacked, the reason leaves the status beside the title for a line of its own. */}
        <TableCell label="Why" className="lt-fs-why">
          {reason ?? ""}
        </TableCell>
        <TableCell label="Space">
          <SpaceCell row={r} />
        </TableCell>
        <TableCell label="Shared folders">
          <FoldersCell row={r} onNote={onNote} />
        </TableCell>
        <TableCell label="On">
          <span className="lt-fs-on">
            <Icon name={KIND_ICON[r.disk.kind]} size={16} />
            <code className="lt-chip-mono">{r.disk.device}</code>
            <span className="sr-only">{`, ${KIND_WORD[r.disk.kind]}`}</span>
          </span>
        </TableCell>
        <TableCell className="lt-end lt-fs-end">
          <span className="lt-fs-actions">
            {/* A found one has one action, so it is the button itself: a menu would only repeat it. */}
            {r.state === "notMounted" ? (
              <Button
                variant="neutral"
                size="sm"
                onClick={() => {
                  onNote(`Opens Mount ${name}.`);
                }}
              >
                {/* One run of text, so the button's gap does not open before the ellipsis. */}
                <span>
                  Mount<span className="sr-only">{` ${name}`}</span>…
                </span>
              </Button>
            ) : (
              <RowActions
                name={name}
                menu={menuFor(r)}
                menuOpen={menuRow === r.id}
                onMenuOpenChange={(o) => {
                  setMenuRow(o ? r.id : null);
                }}
                tabbable
              />
            )}
          </span>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="lt-page lt-fs-page">
      <PageHead title="File systems" />
      <div className="lt-summary lt-fs-summary">
        <p className="lt-summary-words lt-fs-sentences" role="status">
          {sentences.map((s, i) =>
            s.status ? (
              <SummaryProblem key={s.text} status={s.status}>
                {s.text}
              </SummaryProblem>
            ) : (
              <span
                key={s.text}
                className={i === 0 ? "lt-fs-lead" : "lt-fs-sentence"}
              >
                {s.text}
              </span>
            ),
          )}
        </p>
        {phase === "ready" ? (
          <p className="lt-fs-read">
            Read at 10:36
            <Button variant="ghost" size="sm" onClick={retry}>
              Refresh
            </Button>
          </p>
        ) : null}
      </div>
      <div className="lt-frame">
        <TableToolbar aria-label="File system actions" className="lt-toolbar">
          <Button
            variant="primary"
            onClick={() => {
              onNote("Opens Add storage.");
            }}
          >
            <Icon name="file-system" mark="create" size={16} />
            Add storage
          </Button>
        </TableToolbar>
        <Table
          aria-label="File systems"
          busy={phase === "loading"}
          busyLabel="Reading file systems…"
          className="lt-table lt-fs-table"
          frameLabel="File systems, scrolls sideways"
        >
          <TableHeader>
            <TableRow>
              <TableHead>File system</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="lt-fs-why">
                <span className="sr-only">Why</span>
              </TableHead>
              <TableHead>Space</TableHead>
              <TableHead>Shared folders</TableHead>
              <TableHead>On</TableHead>
              <TableHead className="lt-end">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          {phase === "loading" ? (
            <TableBody>
              <TableSkeletonRows rows={4} columns={COLUMNS} />
            </TableBody>
          ) : phase === "error" ? (
            <TableBody>
              <TableStateRow colSpan={COLUMNS}>
                <EmptyState
                  variant="error"
                  title="Could not read the file systems"
                  serverMessage={{
                    label: "The NAS said",
                    text: "Connection timed out.",
                  }}
                  action={
                    <Button variant="neutral" onClick={retry}>
                      Try again
                    </Button>
                  }
                >
                  Check that the NAS is on, then try again. Nothing was changed.
                </EmptyState>
              </TableStateRow>
            </TableBody>
          ) : (
            <>
              {groups.map((g) => (
                <TableBody key={g.id}>
                  <TableGroupRow
                    colSpan={COLUMNS}
                    className="lt-group"
                    heading={
                      <span className="lt-group-head">
                        {g.name}
                        <span className="lt-group-count">
                          {g.rows.length === 1
                            ? "1 file system"
                            : `${String(g.rows.length)} file systems`}
                        </span>
                      </span>
                    }
                    description={g.description}
                  />
                  {g.rows.map(row)}
                </TableBody>
              ))}
              {onlySystem ? (
                <TableBody>
                  <TableStateRow colSpan={COLUMNS}>
                    <EmptyState
                      title="There is no storage for shared folders yet"
                      icon={<Icon name="file-system" size={24} />}
                    >
                      The system drive is kept for openmediavault. Add storage
                      turns a disk into space for shared folders.
                    </EmptyState>
                  </TableStateRow>
                </TableBody>
              ) : null}
            </>
          )}
        </Table>
      </div>
    </div>
  );
}

/** The segment bar and "10%, 16.9 GiB free" (as today); a short label where there is no reading. */
function SpaceCell({ row }: { row: FsRow }) {
  const free = freeGiB(row);
  if (row.usedPercent === null || row.sizeGiB === null || free === null) {
    return row.state === "missing" ? (
      <Missing more="its disk cannot be read">Unknown</Missing>
    ) : (
      <Missing more="it is read once it is mounted">Not read</Missing>
    );
  }
  const mark = row.level > 0 ? row.level : null;
  const over = pastLevel(row);
  const name = fsName(row);
  return (
    <SegmentBar
      size="cell"
      aria-label={`${name}: space used`}
      value={row.usedPercent}
      mark={mark}
      markLabel={mark === null ? undefined : pct(mark)}
      threshold={over ? { status: "warning", label: "Warning" } : undefined}
      valueText={`${pct(row.usedPercent)} used, ${String(free)} GiB free of ${String(row.sizeGiB)} GiB.`}
      figures={
        <>
          <strong>{pct(row.usedPercent)}</strong>, {String(free)}
          {" "}GiB free
        </>
      }
    />
  );
}

/** "3 folders" linked to the list; "None" is what "can I remove it?" needs (2). */
function FoldersCell({
  row,
  onNote,
}: {
  row: FsRow;
  onNote: (text: string) => void;
}) {
  if (row.folders === "other") {
    return <span className="lt-secondary">In use by other settings</span>;
  }
  if (row.folders === 0) {
    return <Missing more="no shared folder is kept on it">None</Missing>;
  }
  const words =
    row.folders === 1 ? "1 folder" : `${String(row.folders)} folders`;
  return (
    <a
      className="lt-fs-link"
      href="#shared-folders"
      onClick={(event) => {
        event.preventDefault();
        onNote(
          `Opens the shared folders list, showing those on ${fsName(row)}.`,
        );
      }}
    >
      {words}
    </a>
  );
}
