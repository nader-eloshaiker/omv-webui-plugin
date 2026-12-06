// SPDX-License-Identifier: GPL-3.0-or-later
// The top of a group's page (redesign-users 6.1), composed as a shared folder's: the answer first (what
// everyone in it can open, then who is in it; nobody in it: that first), the pending line when this
// session saved and did not apply (users 0.4), "Read at" with Refresh, and the jump links. Beside it at
// 1024px and wider (under it below that), the group picture on its plate (1.2): the members, the group
// and the folders its own entries open. The answer follows what is stored, from the same reads and
// rules as the Groups list (groupsTable.ts), so the two agree; the picture follows the page as changed,
// with what is not saved yet dashed in the pending stroke. The picture claims nothing the sentences and
// sections do not say, so the library hides it from assistive technology. Server text as text (UI-2).
import {
  GroupPicture,
  panelClass,
  type GroupPictureProps,
} from "@omv-webui/react-ui-components";
import { useTranslation } from "react-i18next";
import { isolateName } from "../../format/isolate.ts";
import { GROUP_SECTIONS } from "../../groups/groupSections.ts";
import type { GroupOpens } from "../../groups/groupsTable.ts";
import { ZfsReadAt } from "../molecules/ZfsReadAt.tsx";
import { OnThisPage } from "./ZfsPoolTop.tsx";

/** The answer lists people by name up to this many; past it, it counts them. */
const NAMED_PEOPLE = 6;
/** From this many folders, the answer counts them by level (6.1). */
const COUNTED_FOLDERS = 5;

const list = (items: readonly string[]) =>
  new Intl.ListFormat(undefined, { style: "long", type: "conjunction" }).format(
    items,
  );

function useAnswerWords() {
  const { t } = useTranslation();
  const opens = (group: string, folders: readonly GroupOpens[]): string => {
    const g = isolateName(group);
    if (folders.length === 0) {
      return t("group.page.answer.nothing", { group: g });
    }
    const rw = folders.filter((f) => f.level === "rw").map((f) => f.name);
    const ro = folders.filter((f) => f.level === "ro").map((f) => f.name);
    if (folders.length >= COUNTED_FOLDERS) {
      const key =
        ro.length === 0
          ? "group.page.answer.manyRw"
          : rw.length === 0
            ? "group.page.answer.manyRo"
            : "group.page.answer.many";
      return t(key, {
        group: g,
        count: folders.length,
        rw: rw.length,
        ro: ro.length,
      });
    }
    const parts = [
      rw.length === 0
        ? ""
        : t("group.page.answer.rw", { folders: list(rw.map(isolateName)) }),
      ro.length === 0
        ? ""
        : t("group.page.answer.ro", { folders: list(ro.map(isolateName)) }),
    ].filter(Boolean);
    return t("group.page.answer.opens", {
      group: g,
      list: parts.join(t("group.page.answer.and")),
    });
  };
  const members = (group: string, names: readonly string[]): string => {
    if (names.length === 0) {
      return t("group.page.answer.nobody", { group: isolateName(group) });
    }
    if (names.length > NAMED_PEOPLE) {
      return t("group.page.answer.counted", { count: names.length });
    }
    return t("group.page.answer.members", {
      count: names.length,
      list: list(names.map(isolateName)),
    });
  };
  return { opens, members };
}

export function GroupAnswer({
  group,
  members,
  opens,
  pending,
  readAt,
  onRefresh,
  refreshing,
}: {
  group: string;
  /** Who is in it as stored, people whose main group it is included, in natural order. */
  members: readonly string[];
  /** What its own entries open as stored; undefined while the folders are not read. */
  opens: readonly GroupOpens[] | undefined;
  /** Something on this page was saved this session and is not applied (users 0.4). */
  pending: boolean;
  readAt: number;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { t } = useTranslation();
  const words = useAnswerWords();
  const who = words.members(group, members);
  const what = opens === undefined ? "" : words.opens(group, opens);
  const sentences = members.length === 0 ? [who, what] : [what, who];
  return (
    <div className="flex max-w-prose flex-col items-start gap-pair">
      {/* Polite: a Refresh that changes the answer is heard once. */}
      <div role="status" className="flex flex-col gap-1">
        <p className="text-lg text-foreground [overflow-wrap:anywhere]">
          {sentences.filter(Boolean).join(" ")}
        </p>
        {pending ? (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-pending-label">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-pending"
            />
            {t("sharedFolder.page.answer.pending")}
          </p>
        ) : null}
      </div>
      <ZfsReadAt
        at={readAt}
        pollFailed={false}
        polling={false}
        onRetry={onRefresh}
        onRefresh={onRefresh}
        refreshing={refreshing}
      />
    </div>
  );
}

/** The jump links to the page's sections. */
export function GroupOnThisPage({ group }: { group: string }) {
  const { t } = useTranslation();
  const items = [
    [GROUP_SECTIONS.who, t("group.page.who.title")],
    [
      GROUP_SECTIONS.open,
      t("group.page.open.title", { group: isolateName(group) }),
    ],
    [GROUP_SECTIONS.details, t("group.page.details.title")],
    [GROUP_SECTIONS.gone, t("group.page.delete.title")],
  ] as const;
  return <OnThisPage items={items} />;
}

/** The group picture, on its plate beside the answer (or in the add form's rail). */
export function GroupAside({
  picture,
  layout,
}: {
  picture: GroupPictureProps;
  /** `column` in the add form's rail: the plate fills the rail. */
  layout?: "auto" | "column";
}) {
  return (
    <div
      className={panelClass({
        ground: "plate",
        className: `flex w-full max-w-full min-w-0 justify-center px-4 pt-5 pb-3 ${layout === "column" ? "" : "lg:w-[31rem]"}`,
      })}
    >
      <GroupPicture
        {...picture}
        {...(layout === undefined ? {} : { layout })}
      />
    </div>
  );
}
