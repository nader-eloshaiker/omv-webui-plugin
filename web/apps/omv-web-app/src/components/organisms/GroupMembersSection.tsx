// SPDX-License-Identifier: GPL-3.0-or-later
// "Who is in it" (redesign-users 6.2, 7 question 2; phase 5 users design 9.4, 0.5): one row per person,
// in natural order, each with a switch named for what it does ("In family", heard as "In family:
// alex"), the avatar, the name as a link to their page, and their description. A person whose main
// group it is, is on and unavailable with the sentence that says why (set outside this interface; P16:
// no way round it). The library's SwitchPicker has no search: past ten people the section adds its own
// search and "Show: Everyone / Members". A switch is a change, never a save: the page's one save bar
// counts and saves it (6.5), and the add form's run writes it (users 10). Controlled; server text as
// text (UI-2).
import type { UserAccount } from "@omv-webui/react-api-omv/generated";
import { isRpcError } from "@omv-webui/react-api-omv/transport";
import {
  Button,
  Icon,
  PageSection,
  SearchField,
  ServerMessage,
  Skeleton,
  SwitchPicker,
  type SwitchPickerRow,
} from "@omv-webui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { naturalCompare } from "../../groups/groupsTable.ts";
import { initials } from "../../sharedFolders/folderReach.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import { hasOwnPage } from "../../users/nameRules.ts";
import { GroupNameText } from "../atoms/GroupNameText.tsx";
import { PendingMark } from "../atoms/PendingMark.tsx";
import { PersonNameText } from "../atoms/PersonNameText.tsx";
import { QuickFilters } from "../molecules/QuickFilters.tsx";

/** More people than this: the section adds its search and Show filter (redesign-users 10). */
export const MEMBERS_SEARCH_FROM = 10;

export interface PeopleRead {
  data: readonly UserAccount[] | undefined;
  failed: boolean;
  error: unknown;
  retry: () => void;
}

type Show = "all" | "members";

/** The rows, their search and filter, and the read's states, without the section around them. */
export function GroupMembersPicker({
  group,
  users,
  mainGroup,
  saved,
  members,
  onChange,
  saving = false,
  you,
  label,
}: {
  /** The group's name, or the name typed so far in the add form ("" before one). */
  group: string;
  users: PeopleRead;
  /** People whose main group it is: on, and unavailable. */
  mainGroup: readonly string[];
  /** Who is in it as stored (main group included); [] in the add form. */
  saved: readonly string[];
  /** Who is in it now. */
  members: readonly string[];
  onChange: (name: string, on: boolean) => void;
  saving?: boolean;
  /** The signed-in person, "You" after their name. */
  you?: string | null;
  /** The list's accessible name. */
  label: string;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Show>("all");

  if (users.failed) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 text-sm">
        <p>{t("group.members.loadFailed")}</p>
        {isRpcError(users.error) ? (
          <ServerMessage label={t("app.serverMessage")}>
            {users.error.message}
          </ServerMessage>
        ) : null}
        <Button variant="neutral" size="sm" onClick={users.retry}>
          {t("common.tryAgain")}
        </Button>
      </div>
    );
  }
  if (users.data === undefined) {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-pair">
        <span className="sr-only">{t("group.members.loading")}</span>
        <Skeleton shape="block" className="h-14 w-full max-w-[44rem]" />
        <Skeleton shape="block" className="h-14 w-full max-w-[44rem]" />
      </div>
    );
  }
  if (users.data.length === 0) {
    return (
      <p className="text-sm">
        {t("group.members.empty")}{" "}
        <Link to="/usermgmt/users/add" className={routerLinkClass}>
          {t("group.members.emptyLink")}
        </Link>
      </p>
    );
  }

  const name = group === "" ? t("group.page.who.thisGroup") : group;
  const people = [...users.data].sort((a, b) => naturalCompare(a.name, b.name));
  const many = people.length > MEMBERS_SEARCH_FROM;
  const query = search.trim().toLowerCase();
  const isMember = (n: string) => members.includes(n) || saved.includes(n);
  const shown = people.filter(
    (u) =>
      (!many || show === "all" || isMember(u.name)) &&
      (!many ||
        query === "" ||
        u.name.toLowerCase().includes(query) ||
        (u.comment ?? "").toLowerCase().includes(query)),
  );
  const rows: SwitchPickerRow[] = shown.map((u) => {
    const main = mainGroup.includes(u.name);
    return {
      id: u.name,
      name: inertBidi(u.name),
      mark: { initials: initials(inertBidi(u.name)) },
      ...(you === u.name ? { nameNote: t("users.you") } : {}),
      ...(u.comment === undefined || u.comment === ""
        ? {}
        : { line: inertBidi(u.comment) }),
      checked: main || members.includes(u.name),
      initialChecked: main || saved.includes(u.name),
      ...(main
        ? {
            unavailableReason: (
              <Trans
                i18nKey="group.members.mainGroup"
                components={{ name: <PersonNameText value={u.name} /> }}
              />
            ),
          }
        : saving
          ? { unavailableReason: t("common.saving") }
          : {}),
      ...(hasOwnPage(u.name)
        ? {
            render: (
              <Link to="/usermgmt/users/$name" params={{ name: u.name }} />
            ),
          }
        : {}),
    };
  });
  const count = people.filter((u) => members.includes(u.name)).length;
  const memberCount = people.filter((u) => isMember(u.name)).length;

  return (
    <div className="flex max-w-[44rem] min-w-0 flex-col gap-pair">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold text-foreground">
          {t("group.page.who.people")}
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("group.page.who.count", {
            count,
            total: people.length,
            group: isolateName(name),
          })}
        </span>
      </p>
      {many ? (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-pair">
          <SearchField
            label={t("group.members.search")}
            clearLabel={t("group.members.clearSearch")}
            value={search}
            onValueChange={setSearch}
            className="w-full max-w-xs"
          />
          <QuickFilters<Show>
            label={t("group.members.showLabel")}
            value={show}
            onChange={setShow}
            options={[
              {
                value: "all",
                label: t("group.members.show.all"),
                count: people.length,
              },
              {
                value: "members",
                label: t("group.members.show.members"),
                count: memberCount,
              },
            ]}
          />
        </div>
      ) : null}
      {rows.length === 0 ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span>{t("group.members.filtered", { search: search.trim() })}</span>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              setSearch("");
              setShow("all");
            }}
          >
            {t("group.members.clearSearch")}
          </Button>
        </p>
      ) : (
        <SwitchPicker
          aria-label={label}
          rows={rows}
          switchLabel={() =>
            t("group.page.who.switch", { group: isolateName(name) })
          }
          rowLabel={(person) =>
            t("group.page.who.row", {
              group: isolateName(name),
              name: isolateName(person),
            })
          }
          changedLabel={t("group.members.changed")}
          onChange={(id, on) => {
            if (!mainGroup.includes(id) && !saving) {
              onChange(id, on);
            }
          }}
        />
      )}
    </div>
  );
}

/** "Who is in it" on a group's page: the rows in their section, with the pending mark (users 0.4). */
export function GroupMembersSection({
  id,
  group,
  users,
  mainGroup,
  saved,
  members,
  onChange,
  pending,
  reconnect,
  saving,
  you,
}: {
  id: string;
  group: string;
  users: PeopleRead;
  mainGroup: readonly string[];
  saved: readonly string[];
  members: readonly string[];
  onChange: (name: string, on: boolean) => void;
  pending: boolean;
  /** The members were saved just now: computers may need to connect again (users 4.1). */
  reconnect: boolean;
  saving: boolean;
  you: string | null;
}) {
  const { t } = useTranslation();
  return (
    <PageSection
      id={id}
      heading={t("group.page.who.title")}
      icon={<Icon name="person" size={20} />}
      besideHeading={pending ? <PendingMark /> : undefined}
      lead={
        <Trans
          i18nKey="group.members.intro"
          components={{ group: <GroupNameText value={group} /> }}
        />
      }
    >
      <div className="flex max-w-[44rem] min-w-0 flex-col gap-group">
        <GroupMembersPicker
          group={group}
          users={users}
          mainGroup={mainGroup}
          saved={saved}
          members={members}
          onChange={onChange}
          saving={saving}
          you={you}
          label={t("group.page.who.label", { group: isolateName(group) })}
        />
        {reconnect ? (
          <p className="max-w-prose text-sm text-muted-foreground">
            {t("personGroups.reconnect")}
          </p>
        ) : null}
      </div>
    </PageSection>
  );
}
