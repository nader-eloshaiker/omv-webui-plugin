// SPDX-License-Identifier: GPL-3.0-or-later
// The group picture's words and marks (redesign-users 1.2), for a group as its page, the add form or
// the delete dialog has it now: the members (who is not saved yet in the pending stroke), the group,
// and the folders its own entries open. Names from the NAS are made inert (no bidirectional controls).
import type { GroupPictureProps } from "@omv-webui/react-ui-components";
import { useTranslation } from "react-i18next";
import { inertBidi } from "../format/isolate.ts";
import type { GroupOpensNow } from "../groups/groupDraft.ts";
import { initials } from "../sharedFolders/folderReach.ts";

/** The picture draws up to four folders, then "and 2 more". */
const DRAWN_FOLDERS = 4;

/** The picture's words and marks, for a group as the page (or the add form) has it now. */
export function useGroupPicture() {
  const { t } = useTranslation();
  return ({
    name,
    description,
    members,
    added,
    folders,
    state,
  }: {
    name: string;
    description: string;
    /** Who is in it now, in the order the page lists them. */
    members: readonly string[];
    /** Of those, who is not saved yet. */
    added: readonly string[];
    /** What its own entries open now; undefined while not read. */
    folders: readonly GroupOpensNow[] | undefined;
    state?: "present" | "new" | "struck";
  }): GroupPictureProps => {
    const shown = folders ?? [];
    const first = added[0];
    return {
      group: {
        name: inertBidi(name),
        ...(description === "" ? {} : { line: inertBidi(description) }),
        ...(state === undefined ? {} : { state }),
        placeholder: t("group.page.picture.placeholder"),
      },
      members: members.map((m) => ({
        id: m,
        initials: initials(inertBidi(m)),
        pending: added.includes(m),
      })),
      membersLabel:
        members.length === 0
          ? t("groups.nobodyYet")
          : t("group.page.picture.people", { count: members.length }),
      ...(added.length === 0 || first === undefined
        ? {}
        : {
            membersLine:
              added.length === 1
                ? t("group.page.picture.notSavedOne", {
                    name: inertBidi(first),
                  })
                : t("group.page.picture.notSaved", { count: added.length }),
            membersLinePending: true,
          }),
      folders: shown.map((f) => ({
        id: f.id,
        name: inertBidi(f.name),
        level: t(`group.page.picture.${f.level}`),
        pending: f.pending,
      })),
      ...(shown.length > DRAWN_FOLDERS
        ? {
            more: t("group.page.picture.more", {
              count: shown.length - DRAWN_FOLDERS,
            }),
          }
        : {}),
      noFolders: t("group.page.picture.noFolders"),
    };
  };
}
