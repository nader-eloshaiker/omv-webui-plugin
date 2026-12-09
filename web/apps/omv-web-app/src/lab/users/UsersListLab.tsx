// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Users, the people list, redesigned (docs/design/redesign-users.md 2), with the shares
// list's anatomy: the summary line answers first, then "What is a person?", the toolbar (Add a person
// in the accent, the search, the quick filters, Technical columns) and one table grouped into
// Administrators and People. Development only (UI-11): the filters and the search change this page's
// state only; every other action shows a note; nothing is read or written (UI-4).
import {
  Button,
  EmptyState,
  ExternalLink,
  HelpDisclosure,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Page,
  PageHeader,
  PageSection,
  SearchField,
  StatusIcon,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableGroupRow,
  TableHead,
  TableHeader,
  TableRow,
  TableStateRow,
  TableToolbar,
} from "@atrium-ui/react-ui-components";
import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { QuickFilters } from "../../components/molecules/QuickFilters.tsx";
import { routerLinkClass } from "../../shell/linkClass.ts";
import "../zfs/zfs-pages.css";
import "./people.css";
import {
  canOpenWords,
  initials,
  type LabPerson,
  PEOPLE,
  SIGNED_IN,
  someWords,
  SYSTEM_GROUP_WORDS,
  warnedSystemGroups,
} from "./peopleData.ts";

type Note = (text: string) => void;
type Filter = "all" | "admins" | "ssh" | "nothing" | "system";

function fixture(state: string): readonly LabPerson[] {
  if (state === "empty") {
    return [];
  }
  if (state === "power") {
    return PEOPLE.map((p) =>
      p.name === "robin" ? { ...p, system: ["sudo"] } : p,
    );
  }
  return PEOPLE;
}

const opensNothing = (p: LabPerson) =>
  canOpenWords(p.name, p.groups).count === 0;

function matches(p: LabPerson, filter: Filter, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (
    q !== "" &&
    ![p.name, p.description, p.email].some((v) => v.toLowerCase().includes(q))
  ) {
    return false;
  }
  switch (filter) {
    case "all":
      return true;
    case "admins":
      return p.admin;
    case "ssh":
      return p.ssh;
    case "nothing":
      return opensNothing(p);
    case "system":
      return warnedSystemGroups(p).length > 0;
  }
}

export function UsersListLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const people = fixture(state);
  const [filter, setFilter] = useState<Filter>(
    state === "filtered" ? "nothing" : "all",
  );
  const [search, setSearch] = useState("");
  const [technical, setTechnical] = useState(false);
  const none = people.length === 0;

  const counts = {
    all: people.length,
    admins: people.filter((p) => p.admin).length,
    ssh: people.filter((p) => p.ssh).length,
    nothing: people.filter(opensNothing).length,
    system: people.filter((p) => warnedSystemGroups(p).length > 0).length,
  };
  const shown = people.filter((p) => matches(p, filter, search));
  const groups = [
    {
      key: "admins",
      heading: "Administrators",
      description:
        "They can change every setting on this NAS. So can the built-in admin account.",
      rows: shown.filter((p) => p.admin),
    },
    {
      key: "people",
      heading: "People",
      description: undefined,
      rows: shown.filter((p) => !p.admin),
    },
  ].filter((g) => g.rows.length > 0);
  const columns = 5 + (technical ? 1 : 0);
  const open = (name: string) => {
    onNote(`Opens ${name}'s page.`);
  };

  const title = (
    <div className="lzp-title">
      <span className="lzp-plate" aria-hidden="true">
        <Icon name="person" size={24} motion="none" />
      </span>
      <h1 className="text-title text-foreground">Users</h1>
    </div>
  );

  return (
    <Page>
      <PageHeader title={title}>
        {none ? null : (
          <div className="pl-head">
            <div className="lzp-summary-row">
              <Summary
                people={people}
                counts={counts}
                onOpen={open}
                onFilter={() => {
                  setFilter("nothing");
                }}
              />
              <p className="lzp-read-at">
                <span>Read at 08:57 PM</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onNote("Reads the people again.");
                  }}
                >
                  Refresh
                </Button>
              </p>
            </div>
            <HelpDisclosure question="What is a person?">
              <p>
                A person is someone who uses this NAS: they open shared folders
                from their own computer, and can sign in here to change their
                own password.
              </p>
            </HelpDisclosure>
          </div>
        )}
      </PageHeader>

      <PageSection>
        {none ? (
          <Nobody
            onAdd={() => {
              onNote("Opens Add a person.");
            }}
          />
        ) : (
          <div className="pl-stack">
            <TableToolbar aria-label="People" className="pl-toolbar">
              <Button
                variant="primary"
                onClick={() => {
                  onNote("Opens Add a person.");
                }}
              >
                <Icon name="person" mark="create" size={16} />
                Add a person
              </Button>
              <SearchField
                size="sm"
                label={<span className="sr-only">Search people</span>}
                placeholder="Search people"
                clearLabel="Clear the search"
                value={search}
                onValueChange={setSearch}
                className="pl-search"
              />
              <QuickFilters<Filter>
                label="Show"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All", count: counts.all },
                  {
                    value: "admins",
                    label: "Administrators",
                    count: counts.admins,
                  },
                  { value: "ssh", label: "SSH", count: counts.ssh },
                  {
                    value: "nothing",
                    label: "Cannot open anything",
                    count: counts.nothing,
                  },
                  ...(counts.system > 0
                    ? [
                        {
                          value: "system" as const,
                          label: "In system groups",
                          count: counts.system,
                          status: "warning" as const,
                        },
                      ]
                    : []),
                ]}
              />
              <label className="pl-tech">
                <Switch checked={technical} onCheckedChange={setTechnical} />
                Technical columns
              </label>
            </TableToolbar>

            <Table aria-label="People" frameLabel="People">
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Groups</TableHead>
                  <TableHead>Can open</TableHead>
                  <TableHead>SSH</TableHead>
                  {technical ? <TableHead>Email address</TableHead> : null}
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              {groups.length === 0 ? (
                <TableBody>
                  <TableStateRow colSpan={columns}>
                    <EmptyState
                      variant="filtered"
                      action={
                        <Button
                          variant="neutral"
                          size="sm"
                          onClick={() => {
                            setFilter("all");
                            setSearch("");
                          }}
                        >
                          Show everyone
                        </Button>
                      }
                    >
                      {search.trim()
                        ? `No people match "${search.trim()}".`
                        : "Nobody matches this filter."}
                    </EmptyState>
                  </TableStateRow>
                </TableBody>
              ) : (
                groups.map((g) => (
                  <TableBody key={g.key}>
                    <TableGroupRow
                      colSpan={columns}
                      heading={
                        <span className="pl-group-heading">
                          {g.heading}
                          <span className="pl-group-count">
                            {g.rows.length}
                          </span>
                        </span>
                      }
                      description={g.description}
                    />
                    {g.rows.map((p) => (
                      <PersonRow
                        key={p.name}
                        person={p}
                        technical={technical}
                        onOpen={open}
                        onNote={onNote}
                      />
                    ))}
                  </TableBody>
                ))
              )}
            </Table>
          </div>
        )}
      </PageSection>

      <footer className="lzp-footer">
        <div className="lzp-footer-classic">
          <p className="lzp-muted">
            The built-in admin account is not on this list. To change its
            password, sign in as admin and open Your account.
          </p>
          <p className="lzp-muted">
            Importing many people at once, quotas and SSH keys are in the
            classic interface.
          </p>
          <p>
            <ExternalLink
              href="/#/usermgmt/users"
              newTabLabel="(opens in a new tab)"
            >
              Users in the classic interface
            </ExternalLink>
          </p>
        </div>
      </footer>
    </Page>
  );
}

// ---- The summary line ---------------------------------------------------------------------------

function Summary({
  people,
  counts,
  onOpen,
  onFilter,
}: {
  people: readonly LabPerson[];
  counts: { all: number; admins: number; ssh: number; nothing: number };
  onOpen: (name: string) => void;
  onFilter: () => void;
}) {
  const warned = people.filter((p) => warnedSystemGroups(p).length > 0);
  const adminWords =
    counts.admins === 1
      ? "1 is an administrator"
      : `${String(counts.admins)} are administrators`;
  const sshWords = counts.ssh === 0 ? "Nobody may sign in over SSH." : null;
  return (
    <p role="status" className="lzp-summary">
      {warned.map((p) => {
        const groups = warnedSystemGroups(p);
        return (
          <span
            key={p.name}
            className="lzp-summary-problem pl-summary-warn"
            data-status="warning"
          >
            <StatusIcon status="warning" className="size-4" />
            <span>
              <button
                type="button"
                className={routerLinkClass}
                onClick={() => {
                  onOpen(p.name);
                }}
              >
                {p.name}
              </button>{" "}
              has control over the NAS through the system{" "}
              {groups.length === 1 ? "group" : "groups"} {groups.join(", ")}
              .{" "}
            </span>
          </span>
        );
      })}
      <span className="lzp-summary-lead">
        {counts.all} {counts.all === 1 ? "person" : "people"}.{" "}
      </span>
      <span>
        {sshWords === null
          ? `${adminWords}, and ${String(counts.ssh)} may sign in over SSH. `
          : `${adminWords}. ${sshWords} `}
      </span>
      {counts.nothing > 0 ? (
        <span>
          {counts.nothing === 1
            ? "1 person cannot open any shared folder yet: "
            : `${String(counts.nothing)} people cannot open any shared folder yet: `}
          <button type="button" className={routerLinkClass} onClick={onFilter}>
            Cannot open anything
          </button>
          .
        </span>
      ) : null}
    </p>
  );
}

// ---- One row ------------------------------------------------------------------------------------

function PersonRow({
  person: p,
  technical,
  onOpen,
  onNote,
}: {
  person: LabPerson;
  technical: boolean;
  onOpen: (name: string) => void;
  onNote: Note;
}) {
  const can = canOpenWords(p.name, p.groups);
  const you = p.name === SIGNED_IN;
  const warned = warnedSystemGroups(p);
  return (
    <TableRow>
      <TableCell narrow="title" className="pl-person-cell">
        <span className="pl-identity">
          <span className="pl-avatar" aria-hidden="true">
            {initials(p.name)}
          </span>
          <span className="pl-identity-words">
            <span className="pl-name-line">
              <button
                type="button"
                className="lzp-name"
                aria-label={`Open ${p.name}`}
                onClick={() => {
                  onOpen(p.name);
                }}
              >
                {p.name}
              </button>
              {you ? <span className="pl-you">You</span> : null}
            </span>
            {p.description ? (
              <span className="pl-line" dir="auto">
                {p.description}
              </span>
            ) : null}
          </span>
        </span>
      </TableCell>
      <TableCell label="Groups">
        <span className="pl-cell-lines">
          {p.groups.length === 0 ? (
            <span className="lzp-muted">None</span>
          ) : (
            <span>{someWords(p.groups, 2)}</span>
          )}
          {warned.map((g) => (
            <span key={g} className="pl-warn-word">
              <StatusIcon status="warning" className="size-4" />
              System group {g}: {SYSTEM_GROUP_WORDS[g]?.words}
            </span>
          ))}
        </span>
      </TableCell>
      <TableCell label="Can open">
        {can.count === 0 ? (
          <span className="pl-warn-text">Nothing yet</span>
        ) : (
          can.words
        )}
      </TableCell>
      <TableCell label="SSH">
        {p.ssh ? (
          <span className="pl-ssh">
            <Icon name="service-ssh" size={16} motion="none" />
            Yes
          </span>
        ) : null}
      </TableCell>
      {technical ? (
        <TableCell label="Email address">
          {p.email ? (
            <span className="pl-mono">{p.email}</span>
          ) : (
            <span className="lzp-muted">None</span>
          )}
        </TableCell>
      ) : null}
      <TableCell narrow="aside" className="pl-actions">
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="plain"
                size="icon-sm"
                aria-label={`Actions for ${p.name}`}
              />
            }
          >
            <Ellipsis aria-hidden="true" />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem
              onClick={() => {
                onOpen(p.name);
              }}
            >
              Open
            </MenuItem>
            <MenuItem
              onClick={() => {
                onNote(`Opens the new password dialog for ${p.name}.`);
              }}
            >
              Set a new password…
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              onClick={() => {
                onNote(
                  you
                    ? "You cannot delete the account you are signed in with."
                    : `Opens the delete dialog for ${p.name}.`,
                );
              }}
            >
              Delete…
            </MenuItem>
          </MenuContent>
        </Menu>
      </TableCell>
    </TableRow>
  );
}

// ---- Nobody yet ---------------------------------------------------------------------------------

function Nobody({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="pl-nobody">
      <svg
        viewBox="0 0 220 110"
        className="pl-ghost"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          className="pl-ghost-plate"
          x={10}
          y={21}
          width={68}
          height={68}
          rx={14}
        />
        <circle className="pl-ghost-ring" cx={44} cy={55} r={21} />
        <path className="pl-ghost-line" d="M 78 55 H 140" />
        <rect
          className="pl-ghost-plate"
          x={140}
          y={33}
          width={70}
          height={44}
          rx={10}
        />
        <g transform="translate(165 45)" className="pl-ghost-icon">
          <Icon name="shared-folder" size={20} motion="none" />
        </g>
      </svg>
      <div className="pl-nobody-words">
        <p className="lzp-empty-title">
          Nobody uses this NAS yet apart from the built-in admin account.
        </p>
        <p>Add the people who will open its shared folders.</p>
        <div className="lzp-empty-action">
          <Button variant="primary" onClick={onAdd}>
            <Icon name="person" mark="create" size={16} />
            Add a person
          </Button>
        </div>
      </div>
    </div>
  );
}
