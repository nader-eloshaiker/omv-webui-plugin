// SPDX-License-Identifier: GPL-3.0-or-later
// Prototype: Users > Groups, redesigned (docs/design/redesign-users.md 5). The summary line answers
// first, "What is a group?" is one disclosure, then the toolbar (Add a group in the accent, the search,
// the quick filters) and one table by name: the group, who is in it, and what it opens. With no group
// yet, a ghost group of two people beside a ghost folder. Development only (UI-11): search and filters
// change only what this page shows; every other button shows a note; nothing is read or written (UI-4).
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
  PairStack,
  SearchField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableStateRow,
  TableToolbar,
} from "@omv-webui/react-ui-components";
import { Ellipsis, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { QuickFilters } from "../../components/molecules/QuickFilters.tsx";
import "../zfs/zfs-pages.css";
import {
  countPeople,
  GROUPS,
  type LabGroup,
  listWords,
  opened,
  opensCell,
} from "./groupData.ts";
import { AvatarStack, type Note, ReadAt } from "./groupParts.tsx";

type Filter = "all" | "opensNothing" | "nobody";

const matchesFilter = (g: LabGroup, f: Filter) =>
  f === "all" ||
  (f === "opensNothing" && opened(g.access).length === 0) ||
  (f === "nobody" && g.members.length === 0);

const matchesSearch = (g: LabGroup, search: string) => {
  const q = search.trim().toLocaleLowerCase();
  return (
    q === "" ||
    [g.name, g.line, ...g.members].some((w) =>
      w.toLocaleLowerCase().includes(q),
    )
  );
};

export function GroupsListLab({
  state,
  onNote,
}: {
  state: string;
  onNote: Note;
}) {
  const groups = state === "empty" ? [] : GROUPS;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const visible = groups.filter(
    (g) => matchesFilter(g, filter) && matchesSearch(g, search),
  );
  const people = new Set(groups.flatMap((g) => g.members)).size;
  const opensNothing = groups.filter((g) => opened(g.access).length === 0);
  const nobody = groups.filter((g) => g.members.length === 0);

  const add = (
    <Button
      variant="primary"
      onClick={() => {
        onNote("Opens Add a group.");
      }}
    >
      <Icon name="group" mark="create" size={16} />
      Add a group
    </Button>
  );

  return (
    <Page>
      <PageHeader
        title={
          <div className="lzp-title">
            <span className="lzp-plate" aria-hidden="true">
              <Icon name="group" size={24} />
            </span>
            <h1 className="text-title text-foreground">Groups</h1>
          </div>
        }
      >
        {groups.length === 0 ? null : (
          <>
            <div className="lzp-summary-row">
              <p role="status" className="lzp-summary">
                <span>
                  <span className="lzp-summary-lead">
                    {groups.length} groups
                  </span>
                  , with {countPeople(people)} in them.
                </span>
                {opensNothing.length > 0 ? (
                  <span>
                    {opensNothing.length === 1
                      ? "1 group opens no shared folder yet."
                      : `${String(opensNothing.length)} groups open no shared folder yet.`}
                  </span>
                ) : null}
              </p>
              <ReadAt what="the groups" onNote={onNote} />
            </div>
            <HelpDisclosure question="What is a group?">
              <p>
                A group is a set of people. Access given to a group applies to
                everyone in it. Groups give no other powers on the NAS.
              </p>
            </HelpDisclosure>
          </>
        )}
      </PageHeader>

      <PageSection>
        {groups.length === 0 ? (
          <NoGroup add={add} />
        ) : (
          <PairStack>
            <TableToolbar aria-label="Groups" className="lg-toolbar">
              {add}
              <SearchField
                size="sm"
                label={<span className="sr-only">Search groups</span>}
                placeholder="Search"
                clearLabel="Clear the search"
                value={search}
                onValueChange={setSearch}
                className="lg-search"
              />
              <QuickFilters<Filter>
                label="Show"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All", count: groups.length },
                  {
                    value: "opensNothing",
                    label: "Opens nothing",
                    count: opensNothing.length,
                  },
                  {
                    value: "nobody",
                    label: "Nobody in it",
                    count: nobody.length,
                  },
                ]}
              />
            </TableToolbar>
            <Table aria-label="Groups" frameLabel="Groups">
              <TableHeader>
                <TableRow>
                  <TableHead>Group</TableHead>
                  <TableHead>Members</TableHead>
                  <TableHead>Opens</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.length === 0 ? (
                  <TableStateRow colSpan={4}>
                    <EmptyState
                      variant="filtered"
                      action={
                        <Button
                          variant="neutral"
                          size="sm"
                          onClick={() => {
                            setSearch("");
                            setFilter("all");
                          }}
                        >
                          Show all groups
                        </Button>
                      }
                    >
                      {search.trim() === ""
                        ? "No group matches this filter."
                        : `No groups match “${search.trim()}”.`}
                    </EmptyState>
                  </TableStateRow>
                ) : (
                  visible.map((g) => (
                    <GroupRow key={g.name} group={g} onNote={onNote} />
                  ))
                )}
              </TableBody>
            </Table>
          </PairStack>
        )}
      </PageSection>

      <footer className="lzp-footer">
        <div className="lzp-footer-classic">
          <p className="lzp-muted">
            System groups, which the NAS and its programs make, are not listed.
            Importing many groups at once is in the classic interface.
          </p>
          <p>
            <ExternalLink
              href="/#/usermgmt/groups"
              newTabLabel="(opens in a new tab)"
            >
              Groups in the classic interface
            </ExternalLink>
          </p>
        </div>
      </footer>
    </Page>
  );
}

function GroupRow({ group: g, onNote }: { group: LabGroup; onNote: Note }) {
  const opens = opensCell(g.access);
  return (
    <TableRow className="lzp-row">
      <TableCell narrow="title">
        <span className="lzp-identity">
          <span className="lg-row-plate" aria-hidden="true">
            <Icon name="group" size={20} motion="none" />
          </span>
          <span className="lzp-identity-words">
            <button
              type="button"
              className="lzp-name"
              aria-label={`Open group ${g.name}`}
              onClick={() => {
                onNote(`Opens the group ${g.name}.`);
              }}
            >
              {g.name}
            </button>
            {g.line ? <span className="lg-cell-line">{g.line}</span> : null}
          </span>
        </span>
      </TableCell>
      <TableCell label="Members">
        {g.members.length === 0 ? (
          <span className="lzp-muted">Nobody yet</span>
        ) : (
          <span className="lg-members-cell">
            <AvatarStack names={g.members} />
            <span>{listWords(g.members)}</span>
          </span>
        )}
      </TableCell>
      <TableCell label="Opens">
        {opens === "" ? (
          <span className="lg-warning-word">Nothing yet</span>
        ) : (
          <span>{opens}</span>
        )}
      </TableCell>
      <TableCell className="lg-end">
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="plain"
                size="icon-sm"
                aria-label={`More for group ${g.name}`}
              />
            }
          >
            <Ellipsis aria-hidden="true" />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem
              onClick={() => {
                onNote(`Opens the group ${g.name}.`);
              }}
            >
              <Icon name="group" size={16} motion="none" />
              Open
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              onClick={() => {
                onNote(`Asks before deleting the group ${g.name}.`);
              }}
            >
              <Trash2 aria-hidden="true" />
              Delete…
            </MenuItem>
          </MenuContent>
        </Menu>
      </TableCell>
    </TableRow>
  );
}

/** A ghost group of two people beside a ghost folder (5). */
function GhostGroup() {
  return (
    <div className="lzp-empty-picture" aria-hidden="true">
      <svg viewBox="0 0 232 96" width={232} height={96} className="lg-ghost">
        <rect x={14} y={14} width={104} height={68} rx={12} />
        <circle cx={48} cy={38} r={8} />
        <path d="M 34 70 V 67 A 12 12 0 0 1 46 55 H 50 A 12 12 0 0 1 62 67 V 70" />
        <circle cx={84} cy={38} r={8} />
        <path d="M 70 70 V 67 A 12 12 0 0 1 82 55 H 86 A 12 12 0 0 1 98 67 V 70" />
        <path d="M 118 48 H 150" />
        <path d="M154 32.5H168L172.5 37H214a3.5 3.5 0 0 1 3.5 3.5V62a3.5 3.5 0 0 1-3.5 3.5H154a3.5 3.5 0 0 1-3.5-3.5V36a3.5 3.5 0 0 1 3.5-3.5Z" />
      </svg>
    </div>
  );
}

function NoGroup({ add }: { add: ReactNode }) {
  return (
    <div className="lzp-empty">
      <GhostGroup />
      <div className="lzp-empty-words">
        <p className="lzp-empty-title">There are no groups yet.</p>
        <p>
          A group is a set of people; give it access to a shared folder, and
          everyone in it gets that access.
        </p>
        <div className="lzp-empty-action">{add}</div>
      </div>
    </div>
  );
}
