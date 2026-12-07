// SPDX-License-Identifier: GPL-3.0-or-later
// "Groups" on a person's page and in "Add a person" (redesign-users 3.4, 4, 9 point 5; phase 5 users
// design 4.1; 0.5): one switch row per group made in OMV, in natural order, each saying what it opens
// ("Opens Photos and Music", or "Opens no shared folder yet"), its name a link to the group's page. A
// switch is a change, never a save: on the page the one save bar saves it, and the folder rows and the
// picture show its effect at once. System groups are never offered (0.5). The library's SwitchPicker
// has no search: past ten groups the rows get their own search and "Show: All groups / Groups alex is
// in" (redesign-users 10). No groups: the empty sentence with "Add a group".
import type { UserGroup } from "@omv-webui/react-api-omv/generated";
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
import { useTranslation } from "react-i18next";
import { inertBidi, isolateName } from "../../format/isolate.ts";
import { groupHasPage } from "../../groups/groupPage.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";
import {
  groupOpens,
  listWords,
  type PersonFolder,
} from "../../users/personAccess.ts";
import { byName } from "../../users/usersList.ts";
import { QuickFilters } from "../molecules/QuickFilters.tsx";

/** More groups than this: the rows get their search and Show filter (redesign-users 3.4, 10). */
export const GROUPS_SEARCH_FROM = 10;

type Show = "all" | "member";

export interface GroupsRead {
  data: readonly UserGroup[] | undefined;
  failed: boolean;
  error: unknown;
  retry: () => void;
}

/** The rows, their search and filter, and the read's states, without the section round them. */
export function PersonGroupRows({
  name,
  groups,
  folders,
  value,
  initialValue,
  onChange,
  saving = false,
  links = true,
}: {
  /** The person's name, for "Groups alex is in" (in the add form, as typed so far). */
  name: string;
  groups: GroupsRead;
  /** The folder rows, for what each group opens; undefined while read. */
  folders: readonly PersonFolder[] | undefined;
  value: readonly string[];
  initialValue: readonly string[];
  onChange: (next: string[]) => void;
  /** True while a write runs (the rows say "Saving..."); a string is another reason they are read only. */
  saving?: boolean | string;
  links?: boolean;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Show>("all");
  const shownName = isolateName(name);

  if (groups.data === undefined) {
    if (groups.failed) {
      return (
        <div className="flex flex-col items-start gap-2 text-sm">
          <p>{t("personGroups.loadFailed")}</p>
          {isRpcError(groups.error) ? (
            <ServerMessage label={t("app.serverMessage")}>
              {groups.error.message}
            </ServerMessage>
          ) : null}
          <Button variant="neutral" size="sm" onClick={groups.retry}>
            {t("common.tryAgain")}
          </Button>
        </div>
      );
    }
    return (
      <div aria-hidden="true" className="flex flex-col gap-2">
        <Skeleton shape="block" className="h-12 w-full max-w-xl" />
        <Skeleton shape="block" className="h-12 w-full max-w-xl" />
      </div>
    );
  }
  const all = [...groups.data].sort((a, b) => byName(a.name, b.name));
  if (all.length === 0) {
    return (
      <p className="text-sm">
        {t("personGroups.empty")} {t("shares.term.group")}{" "}
        <Link to="/usermgmt/groups/add" className={routerLinkClass}>
          {t("personGroups.emptyLink")}
        </Link>
      </p>
    );
  }
  const many = all.length > GROUPS_SEARCH_FROM;
  const query = search.trim().toLowerCase();
  const isMember = (g: string) => value.includes(g) || initialValue.includes(g);
  const shown = all.filter(
    (g) =>
      (!many || show === "all" || isMember(g.name)) &&
      (!many ||
        query === "" ||
        g.name.toLowerCase().includes(query) ||
        (g.comment ?? "").toLowerCase().includes(query)),
  );
  const opensLine = (group: string): string | undefined => {
    if (folders === undefined) {
      return undefined;
    }
    const opens = groupOpens(folders, group);
    return opens.length === 0
      ? t("personPage.groups.opensNone")
      : t("personPage.groups.opens", {
          list: listWords(opens.map(inertBidi)),
        });
  };
  const rows: SwitchPickerRow[] = shown.map((g) => ({
    id: g.name,
    name: inertBidi(g.name),
    mark: { icon: "group" },
    line: opensLine(g.name),
    checked: value.includes(g.name),
    initialChecked: initialValue.includes(g.name),
    ...(saving === false
      ? {}
      : {
          unavailableReason: saving === true ? t("access.saving") : saving,
        }),
    ...(links && groupHasPage(g.name)
      ? {
          render: (
            <Link to="/usermgmt/groups/$group" params={{ group: g.name }} />
          ),
        }
      : {}),
  }));
  const count = all.filter((g) => value.includes(g.name)).length;

  return (
    <div className="flex max-w-[44rem] min-w-0 flex-col gap-pair">
      <p className="text-sm text-muted-foreground tabular-nums">
        {t("personGroups.count", { count, total: all.length })}
      </p>
      {many ? (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-pair">
          <SearchField
            label={t("personGroups.search")}
            clearLabel={t("access.clearSearch")}
            value={search}
            onValueChange={setSearch}
            className="w-full max-w-xs"
          />
          <QuickFilters<Show>
            label={t("personGroups.show.label")}
            value={show}
            onChange={setShow}
            options={[
              {
                value: "all",
                label: t("personGroups.show.all"),
                count: all.length,
              },
              {
                value: "member",
                label: t("personGroups.show.member", { name: shownName }),
                count: all.filter((g) => isMember(g.name)).length,
              },
            ]}
          />
        </div>
      ) : null}
      {rows.length === 0 ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span>{t("personGroups.filtered", { search: search.trim() })}</span>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              setSearch("");
              setShow("all");
            }}
          >
            {t("access.clearSearch")}
          </Button>
        </p>
      ) : (
        <SwitchPicker
          aria-label={t("personPage.groups.list", { name: shownName })}
          rows={rows}
          switchLabel={(group) =>
            t("personPage.groups.switch", { group: isolateName(group) })
          }
          changedLabel={t("access.changed")}
          onChange={(group, on) => {
            if (saving !== false) {
              return;
            }
            onChange(
              on
                ? [...value.filter((g) => g !== group), group].sort(byName)
                : value.filter((g) => g !== group),
            );
          }}
        />
      )}
    </div>
  );
}

export function PersonGroupsSection({
  id,
  ...props
}: { id: string } & Parameters<typeof PersonGroupRows>[0]) {
  const { t } = useTranslation();
  return (
    <PageSection
      id={id}
      heading={t("personGroups.title")}
      icon={<Icon name="group" size={20} />}
      lead={t("personPage.groups.intro")}
    >
      <PersonGroupRows {...props} />
    </PageSection>
  );
}
